# ContextOS Retrieval Pipeline

## 1. Request entry and pre-retrieval gates

`POST /api/chat` (`backend/src/api/chat.routes.ts`) is the only live caller of the retrieval stack. The handler applies gates in this order before any retrieval work:

1. `authMiddleware`, then a strict UUID check on `req.userId` (401).
2. `validateChatRequest` (`models/message.model.ts`): `message` string, non-empty, at most 100000 characters; `sessionId` string, at most 255 characters; optional `modelId` string (400 on failure).
3. UUID check on `sessionId` (404).
4. `sessionStore.exists(sessionId)`. This method runs `SELECT EXISTS(... WHERE session_id = $1)` with **no user predicate**. `SessionStore.belongsToUser` exists but is not called here. Any authenticated user holding a valid session UUID passes this gate; retrieval itself remains user-scoped, but the user and assistant messages are written into the foreign session.
5. `sessionStore.updateSessionActivity(sessionId)`: one `UPDATE` incrementing `message_count` by 1. Two messages are stored per turn, so the counter undercounts by one per turn.
6. `rawStore.getMessageHistory(sessionId)`, sliced to the last 8 messages, loaded **before** the current user message is stored, so `recentHistory` never contains the current turn.
7. `rawStore.storeMessage` persists the user message.
8. `isSmallTalkMessage`: `GREETING_RE` against messages of at most 48 characters, or `IDENTITY_RE` against messages of at most 60 characters. A match takes the greeting fast path: `promptBuilder.buildGreetingPrompt`, `modelRouter.send(system, user, validated.modelId)`, assistant message stored, both messages queued for async ingestion, and a response with empty memory arrays, `intent: "chitchat"`, `specificity: 0`, and `budgetMax: CONTEXT_BUDGET_DEFAULT` (a local constant 20, not read from config). **No query analysis, document resolution, retrieval, assembly, or reinforcement runs on this path.**
9. `getKnowledgeBaseState(userId)`: two `COUNT(*)` queries over `buckets` and `documents` filtered by user, with no strength predicate. `hasKnowledge` is `memoryCount > 0`, so a fully decayed archive still reports knowledge present.

## 2. Query analysis

`injection/query-analyzer.ts` produces the `QuerySpec` consumed by the retriever, scorer, assembler, and prompt builder. The chat route calls `analyzeWithAI`, wrapped in a try/catch that falls back to `analyze`.

### 2.1 Heuristic analysis

`analyze(queryText)` computes, in order:

**Chitchat.** `isChitchatQuery` requires trimmed length between 1 and 48 and a match against thirteen anchored patterns covering greetings, pleasantries, thanks, farewells, identity questions, and short acknowledgments (`ok`, `cool`, `got it`, `no`, `yeah`, and similar). When true, every other field is zeroed: `keyTerms []`, `expandedTerms []`, `intent "chitchat"`, `specificity 0`, `preferredTypes []`, all flags false except `isChitchat`.

**Key terms.** `extractKeyTerms` lowercases, deletes characters outside `[a-z0-9\s-]`, splits on whitespace, and keeps tokens longer than 2 characters that are not in a roughly 100-entry `STOPWORDS` set. It deduplicates unigrams in first-seen order, then appends every adjacent bigram formed from the **filtered** token list, and slices the concatenation to 10. Unigrams therefore consume the cap first; bigrams appear only when fewer than 10 unigrams survive. The backend declares `compromise` as a dependency, but no reviewed module imports it. Term extraction is regex plus stopword filtering, not NLP chunking.

**Expanded terms.** `buildExpandedTerms` unions two sources. `expandAbstractTerms` scans the lowercased query for each key of the `ABSTRACT_EXPANSIONS` map (roughly 25 keys such as `main contribution`, `results`, `performance`, `what is this about`, `decisions made`) and adds that key's synonym list. Then, for each single-word key term of length at least 4, it adds a naive morphological variant: strip trailing `s` or append `s`, strip trailing `ing` (three characters), strip trailing `ed` (two characters). `sanitizeExpandedTerms` lowercases, strips characters outside `[a-z0-9\s-]`, collapses whitespace, drops values shorter than 3 and single-word stopwords, deduplicates, and caps at 8.

**Intent.** `detectIntent` iterates `INTENT_KEYWORDS` in object insertion order: `recall`, `compare`, `build_on`, `verify`, `explore`, `summarize`, `debug`, `explain`. For each keyword it tests `lower.startsWith(keyword)` or `lower.includes(" " + keyword + " ")`. The first match wins. Because `recall` is first and contains `what`, any query beginning with "what" classifies as `recall`, including "what is X", even though `explore` also lists `what is`. If nothing matches, a trailing `?` yields `explore`, otherwise `recall`.

**Specificity.** `computeSpecificity` starts from the ratio of non-stopword tokens to total tokens, adds 0.1 per match of `/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g` against the **original casing**, adds 0.15 if a quoted phrase is present, adds 0.1 if a number is present, and subtracts 0.2 once if any of seven `BROAD_QUERY_PATTERNS` matches. The result is clamped to `[0,1]`. The proper-noun pattern requires a word boundary after the lowercase run, so camel-case tokens such as `LongStraw` do not match; sentence-initial capitalized words do.

**Flags.** `detectIsAbstract` returns true on any of roughly 70 `ABSTRACT_QUERY_PHRASES` substrings, any `BROAD_QUERY_PATTERNS` match, or a non-empty `expandAbstractTerms` result. `detectDocumentScoped` tests twelve `DOCUMENT_SCOPED_PATTERNS`, including bare `the document`, `the paper`, `the file`, `the pdf`. `detectArchiveMeta` tests nine `ARCHIVE_META_PATTERNS` covering "what papers do I have", "how many documents", "in my archive", and similar.

**Specificity cap.** If `isAbstractQuery || documentScoped` and specificity exceeds 0.45, it is set to 0.45.

**Preferred types.** `detectPreferredTypes` applies seven regex groups (problem, decision, fact, entity, event, preference, code). When none match, it falls back by intent: `debug` to problem and code; `compare` to decision and fact; `verify` to fact and decision; `build_on` to decision, code, fact; default to fact, entity, decision. `sanitizePreferredTypes` keeps only the seven valid values, capped at 4.

**Domain.** `detectDomain` counts substring hits across ten keyword groups and returns the best group when its score is at least 2, otherwise `general`.

### 2.2 AI overlay

`analyzeWithAI` first runs the heuristic. If the heuristic says chitchat, it returns immediately without an AI call. If no `aiClient` was injected, it returns the heuristic. Otherwise it issues one structured call. The system prompt requests `keyTerms` (3 to 8), `intent` (eight values, no chitchat), `domain`, `specificity`, `preferredTypes`, `expandedTerms` (2 to 8), and `documentScoped`. It does not request `isAbstractQuery`, yet the merge reads `parsed.isAbstractQuery`.

The analyzer is wired in `api/dependencies.ts` as `new QueryAnalyzer(modelRouter as any)`. It invokes `generateStructured` when present, otherwise `sendMessage` plus `parseJsonAny`. The chat route itself calls `modelRouter.send`. `ModelRouter`'s method surface is outside this review's file set; if the router exposes neither `sendMessage` nor `generateStructured`, the overlay throws and the catch returns the heuristic result.

Merge semantics:

- `keyTerms`: `sanitizeExpandedTerms([...parsed.keyTerms, ...heuristic.keyTerms], 12)`. AI terms are placed first, so they consume the cap before heuristic terms. The key-term list is sanitized with the **expanded-term** sanitizer (minimum length 3, single stopwords dropped).
- `expandedTerms`: same merge, cap 8.
- `specificity`: parsed number clamped to `[0,1]`, else heuristic. `isAbstractQuery = heuristic || Boolean(parsed.isAbstractQuery)`. If abstract and specificity exceeds 0.45, cap to 0.45. **The document-scoped cap is not re-applied on this path.** An AI result with `documentScoped: true`, `isAbstractQuery: false`, and specificity 0.9 keeps 0.9, whereas the heuristic path would have capped it.
- `documentScoped`: parsed boolean OR heuristic.
- `intent`: parsed value only if it is in the eight-value set, else heuristic.
- `isArchiveMeta`: heuristic only. The AI cannot set it.
- `isChitchat`: false.

Any throw inside the overlay logs at debug and returns the heuristic object.

## 3. Document focus resolution and scope propagation

When the analysis is neither chitchat nor archive-meta, the route calls `resolveTargetDocument(userId, message, queryAnalysis, rawStore, recentHistory)`.

It loads every document for the user via `rawStore.getAllDocuments`, then scores each filename against the query:

| Signal | Score |
|---|---|
| Full filename (lowercased) appears in query | +8 |
| Base name (extension stripped, `[_-.]` to spaces) appears in query | +6 |
| Compact base (spaces removed, length > 5) appears in compact query | +5 |
| Base token present in query tokens, generic token | +0.5 |
| Base token present in query tokens, length ≥ 5 | +3 |
| Base token present in query tokens, other | +2 |
| Follow-up only: token present in last 4 assistant messages, generic | +0.25 |
| Follow-up only: token present in last 4 assistant messages, other | +2.5 |

Query tokens are the message plus `queryAnalysis.keyTerms`, lowercased, stripped to `[a-z0-9\s]`, length > 2. `GENERIC_DOCUMENT_TOKENS` contains 24 terms such as `paper`, `file`, `document`, `pdf`, `final`, `v1`. Follow-up mode activates on `/\b(it|this|that|these|the document|the paper|the file|the book|again|more|overview|summary|summarize|read)\b/i`. History tokens are used only when the token is absent from the query.

Candidates require score ≥ 2.5. They sort by score descending, then filename length ascending. **Ambiguity guard:** if the second candidate's score is within 1 of the top, the function returns no scope. Otherwise the top document becomes `scopeDocId`.

Three different `documentScoped` values then flow to three consumers:

- The **retriever** receives `scopeDocId` as its `documentId` argument and internally builds `effectiveQuerySpec.documentScoped = Boolean(documentId || querySpec.documentScoped)`.
- The **assembler** receives the original `queryAnalysis`, whose `documentScoped` is the analyzer's regex flag, not the resolved scope. The assembler uses this value only for debug logging; suppression does not consult it.
- The **prompt builder** receives `{...queryAnalysis, documentScoped: Boolean(scopeDocId)}`, and the API response reports `documentScoped: Boolean(scopeDocId)`.

## 4. Archive inventory path

When `isArchiveMeta` is true, the route calls `getArchiveInventory(userId)`: documents left-joined to bucket counts, ordered by `MAX(uploaded_at) DESC`, limit 10; then a `ROW_NUMBER()` window per document ordered by importance, strength, last access, keeping the top 3 canonical labels per document.

The inventory is passed to `promptBuilder.buildSystemContextPrompt`. When `isArchiveMeta` and the inventory is non-empty, the builder returns the inventory prompt and **discards the context block entirely**. The route does not skip retrieval for archive-meta queries, so vector search, text search, graph expansion, scoring, and assembly all execute and their output is thrown away at prompt construction. The memory trace, source documents, and connection confidence in the response are still computed from that discarded block.

## 5. Retrieval orchestration

`injection/retriever.ts#retrieve(querySpec, documentId?, userId?)` runs the search stage. It returns `[]` immediately for chitchat.

### 5.1 Term assembly

```
allTerms      = keyTerms + expandedTerms
targetedTerms = buildTargetedTerms(querySpec)          // cap 12
textTerms     = uniqueTerms([...allTerms, ...targetedTerms]).slice(0, 12)
queryText     = allTerms.join(" ") || keyTerms.join(" ")
searchLimit   = documentId ? 30 : 20
```

`buildTargetedTerms` joins `allTerms`, tests three regexes (`RESULTS_QUERY_PATTERN`, `MAIN_QUERY_PATTERN`, `PROBLEM_QUERY_PATTERN`), and adds the corresponding fixed term lists (17, 16, and 13 entries respectively), capped at 12.

`uniqueTerms` lowercases, replaces `%`, `_`, and backslash with spaces, collapses whitespace, drops values shorter than 2, and deduplicates.

Two consequences follow from the ordering. First, **the embedded query is the extracted term list, not the user's sentence.** Word order and phrasing from the original message do not reach the embedding model. Second, `textTerms` concatenates `allTerms` before `targetedTerms` and then slices to 12. Since `allTerms` can hold up to 20 entries (12 key + 8 expanded), targeted terms are frequently cut off entirely and influence only the fallback triggers, not the lexical search.

### 5.2 Embedding and vector search

`embedOnce(text, cacheKey)` trims, returns `[]` under 2 characters, consults an instance-local `Map` cache (5-minute TTL, 1000 entries, oldest-insertion eviction), otherwise calls `embeddingSearcher.generateEmbedding`, which `dependencies.ts` binds to `modelRouter.generateEmbedding`. The retriever performs no dimension validation; a wrong-width vector fails at the `::vector` cast and the catch returns `[]`.

Cache keys are namespaced: `user:<userId>:<lower(queryText)>`, `user:<userId>:scoped:<docId>:<lower(queryText)>`, `scoped:<docId>:<lower(queryText)>`, or the bare lowercased text for the unscoped no-user path. This cache is separate from `EmbeddingGenerator`'s 30-minute, 500-entry cache used during ingestion.

Three vector paths exist:

- `vectorSearchUser`: serializes `[v0,v1,...]`, joins `embeddings` to `buckets`, filters `b.user_id` and optionally `b.document_id`, orders by `e.vector <=> $1::vector`, limits to `searchLimit`, and computes `similarity = 1 - (e.vector <=> $1::vector)`. Rows with non-numeric similarity are dropped.
- `vectorSearchScoped`: used only when a document scope exists but no user id; delegates to `embeddingSearcher.searchSimilarWithinDocument` when present, otherwise returns `[]`.
- `vectorSearch`: no user, no scope; delegates to `embeddingSearcher.searchSimilar`, bound to `EmbeddingStore.searchSimilar`.

Similarity floors are applied after the search: `SCOPED_MIN_SIMILARITY = 0.2` when scoped, `GLOBAL_MIN_SIMILARITY = 0.15` otherwise. Every vector path catches its own errors and returns `[]`.

### 5.3 Lexical search

`textSearchUser(terms, limit, userId, documentId?)` cleans terms to at most 10 and issues **one** statement:

```sql
SELECT b.bucket_id
FROM buckets b
LEFT JOIN bucket_items bi ON bi.bucket_id = b.bucket_id
WHERE b.user_id = $1
  [AND b.document_id = $2]
  AND ( (b.canonical ILIKE $i OR bi.label ILIKE $i OR bi.definition ILIKE $i) OR ... )
GROUP BY b.bucket_id
ORDER BY MAX(b.importance) DESC, MAX(b.strength) DESC
LIMIT $n
```

One parameterized `%term%` pattern per term, shared across the three columns. Ordering uses the **stored** strength column, not the recomputed value. On error it falls back to `textSearch`.

`textSearch` runs up to 10 terms in parallel via `Promise.allSettled`, each calling `textSearcher.searchBuckets(term, ceil(limit / termCount), userId)`. `textSearcher` is `BucketStore`, whose `searchBuckets` matches `canonical ILIKE` or a `bucket_id IN (SELECT ... label ILIKE OR definition ILIKE)` subquery, ordered by `strength DESC`. Results are deduplicated by bucket id. The scoped path passes limit 25, the unscoped no-user path 20.

All lexical matching is leading-wildcard `ILIKE`. No trigram, GIN, or full-text index exists on these columns, so every lexical query is scan-bound.

### 5.4 Direct merge and graph seeds

`mergeDirectResults` builds a `Map<bucketId, {vectorSimilarity, textMatch}>`. Vector results are inserted first; text results set `textMatch = true` on an existing entry or insert with `vectorSimilarity = 0`.

`buildRecentSeedIds` adds `querySpec.recentBucketIds` first, then the top 8 direct matches ranked by `vectorSimilarity + 0.2 * textMatch`, capped at `GRAPH_SEED_LIMIT = 12`. Neither the analyzer nor the chat route ever populates `recentBucketIds`, so in the live path seeds always derive from direct matches.

### 5.5 Overview fallback

`shouldTryOverviewFallback` evaluates in this order:

1. `directMatches.size === 0` → true (rescue-first: a non-empty archive never returns zero candidates).
2. Scoped and not abstract → false.
3. Not abstract and specificity ≥ 0.5 → false.
4. Targeted terms present and fewer than 6 direct matches → true.
5. Query terms contain any of `overview, summary, introduction, abstract, preface, what this` → true.
6. Abstract and fewer than 8 direct matches → true.
7. Otherwise false.

`overviewFallbackSearch` runs `textSearchUser` with those six label terms at limit 10, hydrates the buckets, keeps those whose canonical label contains one of the terms, and returns them with `vectorSimilarity: 0, textMatch: true`. No strength predicate is applied. Hits are merged into `directMatches` only when absent.

### 5.6 Graph expansion

`graphExpand` seeds from `recentSeedIds` (at most 12), falling back to the first 12 direct-match keys. It lazily imports `RelationshipStore` and calls `expandFromBucketIds(seeds, userId, GRAPH_NEIGHBOR_LIMIT * 2)` (80).

`RelationshipStore.expandFromBucketIds` runs two queries: UUID-endpoint rows filtered by user (or null user), then a canonical-join fallback restricted to rows where at least one UUID endpoint is null. Both order by confidence descending and fetch `limit * 2`; results are deduplicated on the id triple and sliced to the limit.

The retriever keeps only neighbors **not** in the seed set, retains the highest-confidence edge per neighbor, and stops at `GRAPH_NEIGHBOR_LIMIT = 40`. If the store call throws or the method is absent, `graphExpandLegacy` issues a direct UUID-endpoint query with the same neighbor logic.

**This is a single hop.** `RelationshipStore.getMultiHop(startIds, 2)` exists but the retriever never calls it. The old README's two-hop claim is not implemented on this path.

The `graphSearcher` object injected through `dependencies.ts` (with `getBySource` and `getByTarget` canonical-join closures) is **never referenced** by `Retriever`. It is dead injection.

### 5.7 High-importance fallback

Triggered when `isAbstractQuery`, or targeted terms exist, or there are no direct matches. One SQL statement:

```sql
SELECT bucket_id FROM (
  SELECT b.bucket_id, b.importance, b.strength, b.last_accessed,
    ROW_NUMBER() OVER (PARTITION BY COALESCE(b.document_id::text,'none')
      ORDER BY b.importance DESC, b.strength DESC, b.last_accessed DESC) AS per_doc_rank,
    CASE WHEN COALESCE(d.domain,'general') = $domain THEN 0 ELSE 1 END AS domain_mismatch
  FROM buckets b LEFT JOIN documents d ON d.document_id = b.document_id
  WHERE b.importance >= 8 AND b.strength >= 0.1 [AND user] [AND document]
) ranked
WHERE per_doc_rank <= 4
ORDER BY domain_mismatch ASC, importance DESC, strength DESC, last_accessed DESC
LIMIT 12
```

The strength floor reads the **stored** column. Returned candidates carry `vectorSimilarity: 0, textMatch: false, graphConnectionCount: 0`.

### 5.8 Candidate cap

Base candidates (direct plus graph) and fallback candidates are merged into a map, base entries winning. The union is sorted by `vectorSimilarity + 0.25 * textMatch + 0.05 * graphConnectionCount` and sliced to `MAX_TOTAL_CANDIDATES = 80`.

## 6. Candidate hydration and strength recomputation

`batchGetBuckets` (user-scoped when a user id exists) and `batchGetItems` (not user-scoped) run in parallel. Items are grouped per bucket.

For each merged candidate the retriever:

1. Drops it if the bucket row is missing, or if a user id is present and `bucket.user_id` differs.
2. Drops it when scoped, the bucket belongs to another document, and `graphConnectionCount === 0`. Graph-connected cross-document candidates survive this filter.
3. Computes `daysSinceAccess` from `last_accessed`, substituting **999** when null.
4. Recomputes the decay rate from importance: `>= 8` high (0.10), `<= 3` low (0.20), otherwise default (0.15). **The stored `decay_rate` column is ignored.** This diverges from `memory/decay.ts#getDecayRate`, which assigns low at importance 4; the retriever assigns default there.
5. Computes `currentStrength = (bucket.strength ?? 0.5) * (1 - rate)^days`, with no rounding.
6. Applies the forgotten gate **only when unscoped**: `currentStrength < config.memory.forgottenThreshold` (0.1) drops the candidate. In document scope, forgotten memories pass through.
7. Selects `bestItem` as the item with the **longest** definition. `BucketStore.getDefinition` selects the **newest** non-null definition, so chat context and the memory detail endpoint can show different definitions for the same bucket.
8. Sets `significance = bestDefinition`. The significance field is an alias of the definition, so the scorer's significance boost is a definition-length bonus.
9. Emits scores: `vectorScore = clamp(vectorSimilarity)`, `textScore = textMatch ? 1 : 0`, `graphScore = min(1, graphConnectionCount * 0.25)`.

Because `graphExpand` deduplicates neighbors before merging, `graphConnectionCount` is at most **1** in the live path. `graphScore` is therefore either 0 or 0.25, never higher.

## 7. Connectivity computation

`batchGetConnectivity` requires a user id; without one it returns an empty map and every candidate receives `fallbackConnectivity`. It issues one statement over `relationships` joined to `buckets` twice, selecting edges whose UUID endpoints intersect the candidate set, with `(r.user_id = $2 OR r.user_id IS NULL)` and both endpoint buckets owned by the user, ordered by confidence descending, limited to `min(2000, candidateCount * 20 + 100)`.

Per candidate it aggregates: distinct neighbor set (`degree`), neighbors in a different document (`crossDocumentDegree`), mean confidence, `edgeToCurrent` when either endpoint's document equals the current document, and `edgeToRecent` when the neighbor is in the seed set.

```
score = 0.45 * min(1, degree / 8)
      + 0.25 * min(1, crossDocumentDegree / 4)
      + 0.20 * avgConfidence
      + 0.10 if connectedToCurrentDocument
      + 0.05 if connectedToRecent
```

`connectedToCurrentDocument` is also true when the candidate's own document equals the current document. `connectedToRecent` is also true when the candidate itself is a seed.

`fallbackConnectivity` returns degree 0, confidence 0, and only the two positional bonuses.

A second scope filter then drops candidates that are cross-document, not connected to the current document, and have neither vector nor text score. Graph-only cross-document candidates therefore survive only when they carry an edge into the current document.

## 8. Scoring

`injection/scorer.ts#score` receives the filtered candidates and `effectiveQuerySpec`.

Query classification inside the scorer tests `RESULTS_QUERY_PATTERN`, `MAIN_QUERY_PATTERN`, and `PROBLEM_QUERY_PATTERN` against `keyTerms.join(" ")` only. Expanded terms and targeted terms are not consulted for these flags. `isBroadQuery` is `specificity < 0.3`.

Per candidate:

```
semantic     = clamp(0.5*vector + 0.3*text + 0.2*graph) * 1.15 if preferredTypes matches
recency      = exp(-0.1 * hoursSinceAccess), or 0.3 when lastAccessed is null
connectivity = clamp(candidate.connectivity.score)
             + 0.10 if currentDocumentId and connectedToCurrentDocument
             + 0.05 if recentBucketIds contains the candidate

raw = 0.45*semantic + 0.30*strength + 0.25*recency + 0.12*connectivity
    + importanceBoost + significanceBoost + overviewBoost
    + documentAffinityBoost + targetBoost - genericPenalty
```

The connectivity bonuses are applied **twice**: once inside the retriever's aggregate and again here. Both are clamped at 1, so the duplication is masked for well-connected candidates and fully additive for weakly connected ones.

| Boost | Condition | Value |
|---|---|---|
| Importance | abstract or main query, importance ≥ 9 / ≥ 8 / ≥ 7 | 0.35 / 0.25 / 0.15 |
| Importance | results query and type fact, importance ≥ 8 | 0.20 |
| Importance | problem query and type problem, importance ≥ 8 | 0.20 |
| Importance | default, importance ≥ 9 | 0.10 |
| Significance | definition length > 100 / > 50 / else | 0.05 / 0.03 / 0.01 |
| Overview | abstract or main query, label contains overview term, importance ≥ 8 / else | 0.30 / 0.15 |
| Document affinity | scoped and candidate document equals current | 0.10 |
| Target match | weighted hits over keyTerms + expandedTerms (label ×2, definition ×1) ≥ 6 / ≥ 4 / ≥ 2 | 0.15 / 0.10 / 0.05 |
| Generic penalty | exact label in the 10-entry generic set | −0.05 |
| Weak fact penalty | type fact, importance ≤ 3, definition < 30 chars | −0.03 |

The target boost counts only analyzer terms; the retriever's targeted terms do not contribute. The overview boost and the generic penalty can both fire on the same label: `overview` exact-match receives +0.15 or +0.30 and −0.05.

**Normalization.** Raw scores sort descending. If the range is below 0.001, every score becomes `1/n`. Otherwise:

```
exp_i = exp((raw_i - max) / max(range, 0.1))
relevance_i = exp_i / sum(exp)
```

For any range ≥ 0.1 the divisor equals the range, so the lowest candidate always receives `exp(-1) ≈ 0.3679` relative to the top. The distribution shape depends only on relative position within the range, not on absolute spread. Below 0.1 the divisor clamps and the distribution flattens. `rank = index + 1`. `config.scorer.tieBreakThreshold` is assigned in the constructor and never read; there is no strength/recency/importance tie-breaking.

The retriever slices the scored list to `config.memory.maxContextMemories` (20) before returning.

## 9. Context assembly

`injection/assembler.ts#assemble(scoredCandidates, queryAnalysis)` receives the original analyzer output, not the retriever's effective spec.

### 9.1 Suppression gate

```
topSemantic       = max(scores.semanticScore)
topText           = max(scores.textScore)          // binary: 0 or 1
broadRecall       = intent in {recall, summarize, explore} and specificity < 0.4
hasDirectEvidence = topSemantic >= 0.12 or topText >= 0.5
suppress          = isChitchat or (not broadRecall and not isAbstractQuery and not hasDirectEvidence)
```

Because `textScore` is binary, the 0.5 text threshold is a boolean test for any lexical match, and any lexical match already yields `semantic ≥ 0.3`, so the text-rescue branch is redundant. The binding region is vector-only candidates: `0.5 * v >= 0.12` requires `v >= 0.24`, while the retriever's floors are 0.15 global and 0.2 scoped. Vector-only hits in `[0.15, 0.24)` or `[0.2, 0.24)` with no text or graph support are suppressed. Graph-only candidates carry `semantic = 0.2 * 0.25 = 0.05` and never clear the floor; they survive only through the broad-recall or abstract bypass.

Suppression returns `emptyResult()`, whose `emptyContextBlock()` has `budgetMax: 0`. The API therefore reports a zero budget whenever injection is suppressed.

### 9.2 Budget

`ForgettingBudget.computeBudget(specificity, n)`: base 20; specificity > 0.8 gives `ceil(20 * 0.6) = 12`; > 0.5 gives `ceil(20 * 0.8) = 16`; otherwise 20; clamped to `[1, n]`, or 0 when `n = 0`.

`enforceBudget` sorts by relevance descending, drops candidates below `MIN_SELECT_RELEVANCE = 0.015`, and caps any single source at `ceil(budget * 0.6)` once more than 2 items are selected. Given the normalization math and the retriever's 20-result cap, the minimum normalized relevance at n = 20 is roughly 0.029, so the 0.015 floor never binds in the live path.

`ensureTypeDiversity` activates when fewer than two concept types are present among at least two selections. It finds a type whose share exceeds 0.7, swaps the **last** dominated item for the **first** remaining candidate of a different type regardless of relevance, and re-sorts.

### 9.3 Second diversity pass and ordering

`applyDiversityConstraint` skips lists of 2 or fewer, caps each source at `floor(budget * 0.6)`, defers overflow, then **backfills** deferred items into remaining slots and slices to the budget. The cap is therefore soft whenever distinct-source candidates are insufficient. For budgets 16 and 12 the assembler's floor (9, 7) is one stricter than the budget module's ceil (10, 8).

`sortByRank` orders by the scorer's rank ascending, falling back to relevance descending.

### 9.4 Output

Selected items become `InjectedMemory` objects with rank re-indexed from 1, then are enriched with `documentId`, `documentFilename = sources[0]`, `connectionConfidence = scores.connectivityScore`, and `connectedToCurrentDocument = Boolean(currentDocumentId && candidate.documentId === currentDocumentId)`. This last field uses **own-document equality only**; it ignores `connectivity.connectedToCurrentDocument`, so a cross-document candidate that the retriever and scorer treated as connected to the current document is reported as not connected in the trace. `connectedMemories` is always `[]`.

The assembler also builds `availableMemories` from **all** scored candidates, including injected ones. The chat route ignores this array and recomputes its own.

`formatContextBlock` emits:

```
=== RETRIEVED MEMORIES FROM THE USER'S KNOWLEDGE BASE ===

(rank) [TYPE] label: definition [strength: NN%] [source: name] [connection: 0.NN] [linked to current document]

=== END OF CANDIDATE MEMORIES ===
```

`timings.retrievalMs` and `timings.scoringMs` are both `Date.now() - start` measured at the same point inside `assemble`, so both report approximately zero. The route measures retrieval and assembly independently and uses those values in the response.

## 10. Trace, hints, and prompt construction

`promptBuilder.buildMemoryTrace(contextBlock, selectedMemories)` slices to 20 and normalizes each item: rank, bucketId, label, conceptType, clamped strength, definition cleaned to 700 characters, source (falling back to documentFilename), documentId, documentFilename, clamped connectionConfidence, connectedToCurrentDocument, and `connectedMemories` via `normalizeConnectedLabels` (cap 5). Since the assembler always supplies an empty array, the connected-label list is empty in the live path.

`enrichMemoryTrace` (chat route) looks up filenames for the trace's document ids scoped to the user, re-normalizes every field, and keeps `connectedMemories` sliced to 5.

`buildSourceDocuments` groups the trace by document id and filename, counts memories per document, and returns the top 5.

`getRelatedDocumentHints` picks the scope document, or the most frequent document id in the trace, calls `relationshipStore.getRelatedDocuments(userId, target, 5)`, and falls back to a direct `document_links` query with `MAX` aggregation across both link directions. Results are normalized and capped at 10.

`buildConnectionConfidence` collects positive `scores.connectivityScore` values from scored candidates **and** positive `connectionConfidence` values from the trace, so the same candidate contributes twice to the average. `connectedMemoryCount` counts trace items with a current-document flag, connected labels, or positive confidence.

`buildSystemContextPrompt` selects a mode:

1. `isArchiveMeta` with a non-empty inventory: inventory prompt, memory block discarded.
2. Empty memory block: empty-context prompt, with separate text for an empty archive versus a populated archive with no match.
3. Otherwise: `BASE_SYSTEM_PROMPT` (persona plus seven hard rules), then one of:
   - `KNOWLEDGE_QUERY_PROMPT` when `KNOWLEDGE_META_PATTERN` matches the raw message, or when abstract with specificity < 0.2, not document-scoped, and intent in recall/explore/summarize. The relevance gate is omitted in this mode.
   - `buildFocusDocumentPrompt` when `queryAnalysis.targetDocumentFilename` is set. **The chat route never passes this field**, so this branch is unreachable from the live path; the route appends its own DOCUMENT FOCUS MODE text instead.
   - `SCOPED_DOCUMENT_PROMPT` plus `ANSWER_PRIORITY` when document-scoped.
   - `ANSWER_PRIORITY` otherwise.
4. Then the formatted candidate block (`formatMemoriesForPrompt`, header "CANDIDATE MEMORIES ... use only if they directly answer the message"), source hints (at most 6 names), connected hints (only when a current-document flag or connected labels exist), `RELEVANCE_GATE` unless in knowledge-query mode, the archive state line, and a context-stats line.

The builder also computes a history-aware `userPrompt`, but the route **discards it** and builds its own via `buildHistoryUserPrompt` (last 8 messages, 1200-character truncation, "Respond only to the current user message"). The route then appends DOCUMENT FOCUS MODE when a focus filename exists, and a SOURCE DISCIPLINE line stating that a source named "conversation" is chat history, not a document.

## 11. Model invocation, response validation, reinforcement

The main path calls `modelRouter.send(systemPrompt, userPrompt, validated.message)`. The third parameter is the model override slot; the small-talk path and the bad-response retry both pass `validated.modelId` there. On the main path the user's message text is passed as the model override.

`isBadAssistantResponse` rejects empty text, text under 3 characters, text equal to the current message, or text equal to any of the last 6 user messages. On rejection the route retries once with an appended instruction and `validated.modelId`; a second rejection substitutes a canned failure string.

The assistant message is stored, both messages are queued via `ingestMessageAsync`, and `injectedMemories` is built from `selectedMemories` through `toApiMemory` with trace fallback. `availableMemories` is recomputed from scored candidates minus injected ids, sliced to `AVAILABLE_MEMORIES_LIMIT = 8`, ranked continuing from the injected count.

`strengthTracker.onMultiAccess(injectedIds)` is awaited inside a try/catch. It reads **stored** strengths (`SELECT strength WHERE bucket_id = ANY`), defaults missing rows to 0.5, and issues one unscoped `UPDATE` per id applying `refreshStrength(stored)`, `last_accessed = now()`, `access_count + 1`. Because it refreshes from the stored value rather than the recomputed strength used for ranking, a decayed-but-unscanned bucket is reinforced from its stale higher value. Only injected memories are reinforced; available candidates are not. `relationshipStore.strengthenCoAccess` exists but is not called on this path.

The response reports `totalMemories = contextBlock.totalCandidates`, `queryAnalysis.documentScoped = Boolean(scopeDocId)`, route-level timings, and `responseIngestion: null`.

## 12. Failure containment and configuration coverage

Every stage degrades independently: AI analysis falls back to heuristic; each vector path returns `[]`; `textSearchUser` falls back to per-term parallel search; graph expansion falls back to legacy SQL then `[]`; overview and high-importance fallbacks return `[]`; connectivity falls back to positional bonuses; a retrieval throw in the route continues with an empty candidate list; an assembly throw continues with an empty block; trace build and enrichment fall back to `[]`; related-document hints fall back to `[]`; model failure returns 502; a bad response triggers one retry then a canned string.

Configuration read on this path: `memory.maxContextMemories`, `memory.forgottenThreshold`, `decay.defaultRate`, `decay.highImportanceRate`, `decay.lowImportanceRate`, `scorer.semanticWeight`, `scorer.strengthWeight`, `scorer.recencyWeight`, `scorer.recencyDecayFactor`, `scorer.connectivityWeight`. Declared but not read here: `scorer.tieBreakThreshold`, `memory.criticalThreshold`, `memory.chunkTargetMin/Max`, `relationship.*`.

## 13. Defect and drift register

| Item | Location | Effect |
|---|---|---|
| Embedded query is term join, not the message | `retriever.retrieve` | Phrasing and word order of the user's sentence never reach the embedding |
| Targeted terms cut by the 12-term cap | `retriever.retrieve` | Targeted terms influence fallback triggers but rarely reach lexical search |
| Single-hop graph expansion | `retriever.graphExpand` | `getMultiHop(2)` exists but is never called; README's two-hop claim is not implemented |
| Injected `graphSearcher` unused | `dependencies.ts`, `retriever.ts` | Dead injection; expansion uses the store or legacy SQL |
| `recentBucketIds` never populated | analyzer, chat route | Graph seeds always derive from direct matches |
| Importance-4 rate divergence | `retriever` vs `memory/decay.ts` | Retriever uses 0.15, decay engine assigns 0.20 |
| Stored `decay_rate` ignored | `retriever` | Rate recomputed from importance; stale stored rate unused here |
| Forgotten gate scope-asymmetric | `retriever` | Forgotten memories retrievable in document scope, invisible globally |
| Stored strength in fallback and lexical ordering | `highImportanceCandidates`, `textSearchUser` | Stale-strong buckets re-enter the pool |
| Longest vs newest definition | `retriever` vs `BucketStore.getDefinition` | Chat context and detail endpoint can show different definitions |
| `significance` aliased to definition | `retriever` | Significance boost is a definition-length bonus |
| `graphConnectionCount` capped at 1 | `graphExpand` + `mergeAllResults` | `graphScore` is 0 or 0.25; graph-only candidates never clear the injection floor |
| Connectivity bonuses double-counted | `retriever` aggregate + `scorer` | +0.10 and +0.05 applied in both places |
| Trace current-document flag uses own-doc equality | `assembler` | Cross-document connected candidates reported as not connected |
| `connectedMemories` always empty | `assembler` | Connected-label hints never fire |
| Three `documentScoped` values | analyzer, retriever, prompt builder, API | Assembler debug, prompt mode, and API report different scopes |
| Builder focus branch unreachable | chat route | `targetDocumentFilename` never passed; route appends its own focus text |
| Builder `userPrompt` discarded | chat route | Route rebuilds the history prompt |
| Model override slot receives the message | chat route main path | `modelRouter.send(..., validated.message)` instead of `modelId` |
| Session existence not user-scoped | `sessionStore.exists` | Cross-tenant writes into a foreign session; retrieval stays scoped |
| `message_count` undercounts | chat route | One increment per turn, two messages stored |
| Archive-meta retrieval discarded | chat route + prompt builder | Full retrieval runs, block thrown away at prompt construction |
| Assembler timings measure nothing | `assembler` | `retrievalMs` and `scoringMs` both near zero; route timings are real |
| Assembler `availableMemories` includes injected | `assembler` | Unused; route recomputes |
| Suppression reports `budgetMax: 0` | `emptyContextBlock` | API shows zero budget on suppression |
| Normalization scale-invariant above range 0.1 | `scorer` | Absolute score spread discarded |
| `tieBreakThreshold` unused | `scorer` | No strength/recency/importance tie-breaking |
| Relevance floor inert at n ≤ 20 | `forgetting-budget` | 0.015 threshold cannot bind given the retriever cap |
| Source cap enforced twice, ceil vs floor, with backfill | budget + assembler | Disagree at budgets 12 and 16; backfill softens the cap |
| Intent keyword precedence | `detectIntent` | "what ..." classifies as recall before explore is considered |
| AI path skips the document-scoped specificity cap | `analyzeWithAI` | Scoped non-abstract AI results keep high specificity |
| AI prompt omits `isAbstractQuery` | `analyzeWithAI` | Field read from the response but never requested |
| `compromise` declared, never imported | backend deps | Term extraction is regex plus stopwords, not NLP |