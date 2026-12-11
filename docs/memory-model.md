# ContextOS Memory Model

## 1. Strength state representation

Every memory bucket carries four fields that jointly determine its strength behavior: `strength` (DOUBLE PRECISION, default 0.5), `decay_rate` (DOUBLE PRECISION, default 0.15), `last_accessed` (TIMESTAMPTZ, default `now()`), and `access_count` (INT, default 1). Initial strength is 0.5, not 1.0. `access_count` starts at 1, counting creation as the first access.

The system maintains two representations of the same quantity.

**Stored strength** is the materialized value in `buckets.strength`. It is written by the decay scan, by reinforcement, by bucket merges, and by direct update APIs.

**Computed strength** is derived on read as `stored * (1 - rate) ^ days_since_last_access`. It is never persisted at read time.

Between scans these two values diverge by design. Reads that require freshness compute; the scan reconciles. Three independent code paths resolve the decay rate, and they do not agree.

| Path | Rate source | importance 8+ | importance 5 to 7 | importance 4 | importance 3 or less |
|---|---|---|---|---|---|
| `memory/decay.ts#getDecayRate` | importance | 0.10 | 0.15 | **0.20** | 0.20 |
| `memory/decay.ts#getCurrentStrength`, decay scan, reminder scan | stored `decay_rate` column | whatever was written at creation | whatever was written | whatever was written | whatever was written |
| `injection/retriever.ts` | importance, recomputed | 0.10 | 0.15 | **0.15** | 0.20 |

Two consequences follow.

**Importance 4 diverges.** `getDecayRate` assigns 0.20 at creation because its second branch tests `>= 5`. The retriever's second branch tests `<= 3`, so importance 4 falls through to the default 0.15. A bucket created at importance 4 therefore decays 25 percent faster in the scan and in reminder evaluation than it does in retrieval. Importance 4 is the minimum accepted by the extractor (`MIN_CONCEPT_IMPORTANCE = 4`), so this affects the entire lowest-importance class of extracted memories.

**Merges widen the gap.** `mergeIntoBucket` raises importance with `GREATEST(importance, $1)` but never recomputes `decay_rate`. A bucket created at importance 4 that merges up to importance 9 retains a stored rate of 0.20. The scan and reminder scan continue using 0.20. The retriever, which ignores the stored column entirely, switches to 0.10. The same bucket now decays at twice the rate depending on which subsystem reads it.

The retriever's recomputation is explicit:

```ts
let effectiveRate = config.decay.defaultRate;
if (importance >= 8) effectiveRate = config.decay.highImportanceRate;
else if (importance <= 3) effectiveRate = config.decay.lowImportanceRate;

const currentStrength =
  (bucket.strength ?? 0.5) * Math.pow(1 - effectiveRate, daysSinceAccess);
```

`daysSinceAccess` is `(now - last_accessed) / 86400000`, fractional. When `last_accessed` is null the retriever substitutes **999 days**. At rate 0.15 that yields `0.85^999`, on the order of 1e-70, which is below every threshold. A null access timestamp is therefore treated as effectively forgotten.

Configuration is duplicated across two namespaces. `config.memory` and `config.decay` both expose `strongThreshold`, `fadingThreshold`, `criticalThreshold`, and `forgottenThreshold`, populated from the same environment variables. The retriever reads `config.memory.forgottenThreshold`; the decay module reads `config.decay.*`. Values are identical, access paths are not.

## 2. Decay mathematics

### 2.1 The function

```
strength(t) = clamp(initial * (1 - r)^t, 0, 1)
t = (now - last_accessed) / 86_400_000   [fractional days]
```

`computeStrength` in `memory/decay.ts` implements this with three specific behaviors:

1. `t <= 0` returns `initialStrength` **unchanged**, without clamping or rounding. A future-dated `last_accessed` returns the raw stored value.
2. The result is rounded to four decimal places: `Math.round(decayed * 10000) / 10000`.
3. The result is clamped to `[0, 1]` after rounding.

Decay is continuous in time, not stepped per calendar day. A memory accessed six hours ago has already lost `1 - (1-r)^0.25` of its strength.

### 2.2 Rate assignment

```
r(importance) = 0.10   importance >= 8   (HIGH_IMPORTANCE_DECAY_RATE)
              = 0.15   importance >= 5   (DEFAULT_DECAY_RATE)
              = 0.20   otherwise         (LOW_IMPORTANCE_DECAY_RATE)
```

The rate is written once at bucket creation and never updated by any reviewed code path. `BucketStore.updateBucket` accepts a `decayRate` parameter, so an explicit API write can change it, but no automatic mechanism does.

### 2.3 Derived time constants

Half-life is `ln(0.5) / ln(1 - r)`. Time to fall from strength `s0` to threshold `s1` is `ln(s1/s0) / ln(1 - r)`.

| Rate | Half-life | 1.0 to 0.7 (strong exit) | 1.0 to 0.4 (critical entry) | 1.0 to 0.1 (forgotten) |
|---|---|---|---|---|
| 0.10 | 6.58 d | 3.38 d | 8.70 d | 21.85 d |
| 0.15 | 4.27 d | 2.20 d | 5.64 d | 14.17 d |
| 0.20 | 3.11 d | 1.60 d | 4.11 d | 10.32 d |

From the actual creation strength of 0.5:

| Rate | 0.5 to 0.4 (critical entry) | 0.5 to 0.1 (forgotten) |
|---|---|---|
| 0.10 | 2.12 d | 15.28 d |
| 0.15 | 1.37 d | 9.90 d |
| 0.20 | 1.00 d | 7.21 d |

At the low rate, a newly created memory enters the critical tier after approximately one day and becomes forgotten after approximately one week. At the high rate those intervals are roughly two days and fifteen days. These are derived from the formula, not measured.

Decay is strictly monotonic decreasing for `r > 0` and `t > 0`. Strength cannot increase through decay. Any increase requires reinforcement or a direct write.

### 2.4 Rounding and the scan skip gate

The decay scan skips a bucket when `|computed - stored| < 0.001`. Because the stored value is only updated when the accumulated change exceeds that gate, the stored strength lags the true value. The lag is bounded by the time required to accumulate 0.001 of change:

```
lag ≈ 0.001 / (s * r)   days
```

At `s = 0.4`, `r = 0.15` this is 0.0167 days, approximately 24 minutes. Near the forgotten boundary at `s = 0.1`, `r = 0.20` it is 0.05 days, approximately 72 minutes. Tier crossings detected by the scan therefore trail the true crossing by up to that interval, plus the scheduling interval of the scan itself.

## 3. Reinforcement dynamics

### 3.1 The function

```
s' = min(1, s * retainWeight + boost * accessBoostWeight)
   = min(1, s * 0.7 + 1.0 * 0.3)
```

`refreshStrength` rounds to four decimals. `RETAIN_WEIGHT` defaults to 0.7 and `ACCESS_BOOST_WEIGHT` to 0.3. The boost parameter defaults to 1.0 and no reviewed caller passes a different value.

This is an affine contraction toward 1.0. The distance to 1.0 shrinks by a factor of 0.7 per access:

```
1 - s' = 0.7 * (1 - s)
```

From the creation strength of 0.5, successive accesses yield 0.65, 0.755, 0.8285, 0.88, 0.916, 0.9412, 0.9588, 0.9712, 0.9798, 0.9859. Five accesses cross the strong threshold of 0.7 on the second access. Ten accesses reach 0.9859.

### 3.2 The rounding absorbing state

Because `refreshStrength` rounds to four decimals, repeated reinforcement from below **cannot reach 1.0**. At `s = 0.9999`:

```
0.9999 * 0.7 + 0.3 = 0.99993
round(0.99993 * 10000) / 10000 = 0.9999
```

0.9999 is an absorbing state under the JavaScript reinforcement path. The value stalls there indefinitely. Reaching exactly 1.0 requires either a single refresh from a value at or above 0.99995, which is unreachable at four-decimal precision from below, or a write that bypasses the rounding.

The SQL merge path bypasses it. `mergeIntoBucket` executes:

```sql
strength = LEAST(1.0, strength * $2 + 1.0 * $3)
```

with no rounding. Full float precision is retained, so the merge path can converge to 1.0. **The two reinforcement implementations have different fixed-point behavior.** JavaScript reinforcement saturates at 0.9999; SQL merge reinforcement saturates at 1.0.

### 3.3 Trigger points

Four write paths modify strength.

**Bucket merge (ingestion time).** `BucketStore.mergeIntoBucket` and the bulk `UPDATE ... FROM (VALUES ...)` in `bulkUpsertBuckets` apply the refresh formula, set `last_accessed = now()`, and increment `access_count`. This fires whenever an extracted concept collides with an existing normalized key. It is the highest-frequency reinforcement path in the system.

**Post-injection reinforcement (chat time).** `api/chat.routes.ts` calls, after the model response is stored and before the HTTP response is sent:

```ts
if (injectedIds.length > 0) {
  try {
    await strengthTracker.onMultiAccess(injectedIds);
  } catch (error) {
    logger.warn("Strength tracking failed", { ... });
  }
}
```

`injectedIds` is derived from `injectedMemories`, filtered by the UUID pattern. Only **injected** memories are reinforced. Candidates that were scored and returned as `availableMemories` are not. The call is awaited, so it contributes to request latency, but failure is swallowed and does not fail the request.

`onMultiAccess` reads current strengths with one `WHERE bucket_id = ANY($1)` query, then issues **one UPDATE per bucket sequentially**:

```sql
UPDATE buckets
SET strength = $1, last_accessed = now(), access_count = access_count + 1
WHERE bucket_id = $2
```

For a full budget of 20 injected memories this is one SELECT plus 20 sequential UPDATEs on the critical path. There is no batching. Ids absent from the SELECT default to 0.5 before refresh. The UPDATE has **no user predicate**, so the method itself is not tenant-scoped; scoping is inherited from the user-scoped retrieval that produced the ids.

**Single access.** `StrengthTracker.onAccess(bucketId, currentStrength)` applies `refreshStrength(currentStrength)` and writes strength, `last_accessed`, and `access_count`. The caller supplies the current strength; the method does not read it.

**Direct write.** `StrengthTracker.applyStrengthUpdate` and `BucketStore.updateStrength` write a clamped value without touching `last_accessed` or `access_count`. `BucketStore.updateAccess` writes a caller-supplied strength and resets the access timestamp and counter.

Reinforcement never modifies `importance`, `decay_rate`, `canonical`, or `concept_type`.

### 3.4 The boost action defect

`api/reminders.routes.ts` implements the `boost` reminder action as:

```ts
for (const bucketId of bucketIds) {
  await strengthTracker.onAccess(bucketId, Date.now());
}
```

The second parameter of `onAccess` is `currentStrength`. `Date.now()` returns a millisecond epoch on the order of 1.7e12. Substituting:

```
s' = min(1, round((1.7e12 * 0.7 + 0.3) * 10000) / 10000) = 1
```

Every boost therefore sets strength to exactly **1.0**, regardless of the prior value. The action produces the intended qualitative outcome (a full refresh) through accidental saturation of the `min(1, ...)` clamp, not through correct proportional reinforcement. It is also the only reviewed path that reaches exactly 1.0. Per-bucket failures are caught and logged at debug level, so a partial boost silently succeeds.

### 3.5 What reinforcement does not do

Co-access edge strengthening exists as `RelationshipStore.strengthenCoAccess(bucketIds)`, which increments relationship confidence by 0.05 for every unordered pair in both orientations, twice (once by UUID pair, once by canonical pair, so a fully populated row receives +0.10). **The chat route does not call it.** `relationshipStore` is destructured in `chat.routes.ts` but used only for `getRelatedDocumentHints`. Co-access confidence reinforcement is present in the codebase and uninvoked in the reviewed chat surface.

## 4. Hierarchical memory tiers

### 4.1 Classification

`categorize(strength)` in `memory/decay.ts`:

```
strength >= 0.7   -> strong
strength >= 0.4   -> fading
strength >= 0.1   -> critical
otherwise         -> forgotten
```

Bands are `[0.7, 1.0]`, `[0.4, 0.7)`, `[0.1, 0.4)`, `[0.0, 0.1)`.

`CRITICAL_THRESHOLD` is configured with a default of 0.4 and exposed through both `config.memory.criticalThreshold` and `config.decay.criticalThreshold`. **`categorize` never reads it.** The critical band's lower bound is `forgottenThreshold` (0.1) and its upper bound is `fadingThreshold` (0.4). The configured critical threshold is inert.

### 4.2 The SQL count divergence

`BucketStore.countByCategory` classifies in SQL with hardcoded bounds that do not match `categorize`:

```
strong:    strength >= 0.7
fading:    strength >= 0.1 AND strength < 0.7
critical:  strength >= 0.01 AND strength < 0.4
forgotten: strength < 0.1
```

Two independent errors compound here.

**Band overlap.** The fading predicate spans `[0.1, 0.7)`, which fully contains the critical band `[0.1, 0.4)`. Every critical bucket is counted as both fading and critical. The four counts sum to more than the total bucket count.

**State source.** The SQL reads the **stored** column. `StrengthTracker.bulkStatus` and `getMemoriesByCategory` compute strength from `last_accessed` before classifying. Between scans the stored value is higher than the computed value, so the SQL counts skew toward stronger tiers relative to the computed counts.

The critical lower bound of 0.01 also differs from the authoritative 0.1, excluding buckets in `[0.0, 0.01)` from the critical count while `categorize` places them in forgotten. That specific difference is consistent with the forgotten band, but the 0.01 constant has no counterpart anywhere else in the model.

### 4.3 Distribution ranges

`StrengthTracker.getStrengthDistribution` bins computed strength into five ranges: `[0.9, 1.0]`, `[0.7, 0.9)`, `[0.4, 0.7)`, `[0.1, 0.4)`, `[0.0, 0.1)`. The top range is inclusive at 1.0; all others are exclusive at the upper bound. This splits the strong tier into two bins and otherwise mirrors `categorize` exactly. It is the only aggregate view that agrees with the authoritative classification.

### 4.4 Full-scan fan-out

`bulkStatus()` executes `SELECT * FROM buckets` with **no user filter and no pagination**, then computes strength and category per row in JavaScript. Seven methods route through it:

`getMemoriesByCategory`, `getCriticalMemories`, `getStrongMemories`, `getFadingMemories`, `getForgottenMemories`, `getStrengthDistribution`, and `Scanner.getScanStatus`.

Each invocation is a full-table read plus O(N) computation. `getCriticalMemories` calls `getMemoriesByCategory`, which calls `bulkStatus`, then discards three of the four category arrays. There is no shared cache between calls.

`DecayEngine.getBucketsByCategory` and `getAverageStrength` perform their own independent full-table reads with the same per-row computation.

`Scanner.getScanStatus` calls `bulkStatus()` and then returns `new Date()` for all three timestamps:

```ts
const { summary } = await this.strengthTracker.bulkStatus();
return {
  lastDecayScan: new Date(),
  lastStrengthScan: new Date(),
  lastCleanupScan: new Date(),
};
```

The scan result is discarded. The method performs a full-table scan to produce three fabricated timestamps. No scan timestamp is persisted anywhere in the schema.

### 4.5 Tier semantics are read filters, not storage tiers

No reviewed module moves a forgotten memory to separate storage. There is no cold-tier table, no S3 archival write for memories, and no reactivation path that resets strength to a fixed value on retrieval. A forgotten bucket retains its row, its embedding, its relationships, and its bucket items unchanged.

What "forgotten" actually does:

- Excluded from **unscoped** retrieval by the strength gate in `retriever.ts`.
- Excluded from `BucketStore.getTopUserMemories`, which applies `b.strength >= config.memory.forgottenThreshold` on the stored column.
- Included in the reminder scan, which selects `critical` **or** `forgotten`.
- **Not** excluded from document-scoped retrieval (see section 6.1).
- **Not** excluded from graph expansion, which traverses relationships without any strength predicate.
- Counted in `getKnowledgeBaseState`, which runs `SELECT COUNT(*) FROM buckets WHERE user_id = $1` with no strength filter. A user whose entire knowledge base has decayed to forgotten still reports `hasKnowledge: true`.

Forgotten is a soft read filter applied inconsistently across access paths, not an archive state.

## 5. Strength in relevance scoring

### 5.1 The strength term

`injection/scorer.ts` computes a raw score per candidate:

```
raw = 0.45 * semantic
    + 0.30 * strength
    + 0.25 * recency
    + 0.12 * connectivity
    + importanceBoost + significanceBoost + overviewBoost
    + documentAffinityBoost + targetBoost
    - genericPenalty
```

The strength term consumes `candidate.strength`, which the retriever has already recomputed and clamped. The scorer does not recompute decay. It applies `clampUnit` and uses the value directly.

The three primary weights sum to 1.0. Connectivity (0.12) is additive beyond that unit budget, and the boosts are additive on top. A candidate with strong connectivity and multiple boosts can exceed a raw score of 1.0.

### 5.2 Two independent clocks

The model contains two distinct time-decay processes with different time constants.

**Strength decay** operates per day, importance-dependent: `(1 - r)^days`. Half-life 3.11 to 6.58 days.

**Recency decay** operates per hour with a fixed constant: `exp(-0.1 * hours_since_access)`. Half-life `ln(2) / 0.1 = 6.93 hours`. When `lastAccessed` is null the recency term returns the constant **0.3**, not zero.

The half-lives differ by a factor of roughly 10.7 to 22.8. After 24 hours without access:

| Term | Value at 24 h | Weighted contribution |
|---|---|---|
| strength (r = 0.15, from 1.0) | 0.85 | 0.30 * 0.85 = 0.255 |
| recency | exp(-2.4) = 0.0907 | 0.25 * 0.0907 = 0.0227 |

After one day the recency term has collapsed to under 10 percent of its peak while strength retains 85 percent. Recency is effectively a same-session signal; strength is the multi-week signal. A single access resets `last_accessed`, which restores recency to 1.0 and simultaneously boosts strength, so the two clocks are always reset together but diverge at different rates thereafter.

### 5.3 Scale-invariant normalization

Raw scores are sorted descending, then normalized:

```ts
const range = maxRaw - minRaw;
if (range < 0.001) {
  normalizedScores = sorted.map(() => 1.0 / sorted.length);
} else {
  const expScores = sorted.map(r =>
    Math.exp((r.rawScore - maxRaw) / Math.max(range, 0.1))
  );
  normalizedScores = expScores.map(v => v / expSum);
}
```

The divisor is `max(range, 0.1)`. For any batch where `range >= 0.1`, the divisor equals the range, so the exponent for the lowest-scoring candidate is exactly `(min - max) / range = -1`. The minimum always receives `exp(-1) = 0.3679` relative to the maximum, **regardless of the absolute spread**.

The normalized distribution therefore depends only on each candidate's relative position within the range, not on how far apart the raw scores actually are. A batch where the top score beats the bottom by 0.11 produces the same relevance distribution as a batch where it beats it by 2.0. Confidence information encoded in the absolute spread is discarded whenever the range exceeds 0.1.

For `0.001 <= range < 0.1` the divisor clamps to 0.1, so the minimum exponent is `-range / 0.1`, strictly greater than -1, producing a flatter distribution. Below 0.001 the distribution is uniform.

The configured `SCORER_TIE_BREAK_THRESHOLD` (0.05) is assigned to `this.tieBreakThreshold` in the constructor and **never read**. Rank is assigned purely by sorted position: `rank: index + 1`. The `tieBreakingMs` debug field measures a map operation, not a tie-break.

### 5.4 Significance is aliased to definition

The retriever constructs candidates with:

```ts
const bestDefinition = bestItem?.definition ?? null;
candidates.push({
  definition: bestDefinition,
  significance: bestDefinition,
  ...
});
```

`significance` is the same string as `definition`. The scorer's `computeSignificanceBoost` awards 0.05 for length over 100, 0.03 over 50, else 0.01. Because significance is the definition, this boost is a **definition-length bonus**, not a separate significance signal. Every candidate with a non-null definition receives at least 0.01.

### 5.5 Best-item selection diverges from the detail API

The retriever selects the item with the **longest** definition:

```ts
const bestItem = items.reduce((best, item) =>
  (item.definition?.length || 0) > (best.definition?.length || 0) ? item : best,
  items[0]);
```

`BucketStore.getDefinition` selects the **most recent** non-null definition:

```sql
SELECT definition FROM bucket_items
WHERE bucket_id = $1 AND definition IS NOT NULL
ORDER BY timestamp DESC LIMIT 1
```

A bucket whose newest evidence is shorter than an older item shows different definitions in chat context and in the memory detail endpoint. The retriever's choice is length-maximizing; the store's is recency-maximizing.

### 5.6 Double-counted connectivity bonuses

The retriever computes a connectivity score:

```
score = 0.45 * min(1, degree / 8)
      + 0.25 * min(1, crossDocumentDegree / 4)
      + 0.20 * avgConfidence
if (connectedToCurrentDocument) score += 0.1
if (connectedToRecent)          score += 0.05
```

The scorer then computes:

```ts
let score = clampUnit(candidate.connectivity.score);
if (currentDocumentId && candidate.connectivity.connectedToCurrentDocument)
  score = Math.min(1, score + 0.1);
if (recentBucketIds.has(candidate.bucketId))
  score = Math.min(1, score + 0.05);
```

The current-document bonus (+0.1) and the recent-memory bonus (+0.05) are applied **twice**, once inside the retriever's aggregate and once in the scorer. Both are subject to clamping at 1.0, so the double application is partially masked for well-connected candidates but fully additive for weakly connected ones. A candidate with degree 0 connected to the current document receives 0.1 from the retriever and 0.2 after the scorer, contributing `0.12 * 0.2 = 0.024` to the raw score where a single application would contribute 0.012.

## 6. Retrieval-time strength gates

### 6.1 The forgotten exclusion is scope-asymmetric

```ts
if (!documentId && currentStrength < config.memory.forgottenThreshold) {
  continue;
}
```

The forgotten filter applies **only when no document scope is active**. In document-scoped retrieval, forgotten memories pass through with their computed near-zero strength. They then compete on semantic, connectivity, and boost terms. A forgotten memory with a strong lexical match to the query can be injected in document scope while being invisible in global scope.

This is the single largest behavioral asymmetry in the memory model. The same bucket at the same instant is retrievable or not depending on whether the chat route resolved a target document.

### 6.2 Similarity floors

Vector results are filtered before merging:

```
GLOBAL_MIN_SIMILARITY = 0.15   (unscoped)
SCOPED_MIN_SIMILARITY = 0.20   (document-scoped)
```

These apply to cosine similarity, not to strength. A strong memory below the similarity floor is excluded; a weak memory above it survives subject to the strength gate.

### 6.3 Fallback paths use stored strength

Three retrieval fallbacks bypass the recomputed-strength gate.

**High-importance fallback.** Triggered when `isAbstractQuery` is true, targeted terms exist, or no direct matches were found. Its SQL predicate is:

```sql
WHERE b.importance >= 8 AND b.strength >= 0.1
```

This reads the **stored** column. A bucket whose stored strength is 0.15 but whose computed strength has fallen to 0.02 passes this filter. It then enters the candidate pool, where the recomputed strength gate applies only in unscoped mode. In document scope it survives with near-zero strength.

The fallback ranks per document with `ROW_NUMBER() OVER (PARTITION BY COALESCE(document_id::text,'none') ORDER BY importance DESC, strength DESC, last_accessed DESC)`, keeps `per_doc_rank <= 4`, orders by domain match then importance then strength then recency, and limits to 12.

**Text search ordering.** `textSearchUser` orders by `MAX(b.importance) DESC, MAX(b.strength) DESC` on stored strength. Lexical candidate selection is therefore strength-biased using the stale value.

**Overview fallback.** `overviewFallbackSearch` searches six overview terms and returns hits with `vectorSimilarity: 0, textMatch: true`. It applies no strength predicate at all. Its trigger condition includes a rescue-first rule: `if (directMatches.size === 0) return true`, so a non-empty knowledge base always produces candidates even when nothing matched.

### 6.4 Candidate volume caps

```
GRAPH_SEED_LIMIT               = 12
GRAPH_NEIGHBOR_LIMIT           = 40
HIGH_IMPORTANCE_FALLBACK_LIMIT = 12
MAX_TOTAL_CANDIDATES           = 80
final result cap               = config.memory.maxContextMemories (20)
```

Pre-scoring, candidates are merged and sorted by `vectorSimilarity + 0.25 * textMatch + 0.05 * graphConnectionCount`, then sliced to 80. After scoring, results are sliced to 20. The assembler therefore never receives more than 20 candidates, and the budget operates within that already-capped set.

### 6.5 The injection suppression gate

`injection/assembler.ts` decides whether any context is injected:

```
hasDirectEvidence = topSemantic >= 0.12 OR topText >= 0.5
broadRecall       = intent in {recall, summarize, explore} AND specificity < 0.4
suppress          = isChitchat OR (NOT broadRecall AND NOT isAbstractQuery AND NOT hasDirectEvidence)
```

Because the retriever sets `textScore` to a binary 1.0 or 0.0, `topText` is either 0 or 1. The threshold 0.5 is therefore a **boolean test for the presence of any lexical match**, not a graded comparison.

The semantic score is `0.5 * vector + 0.3 * text + 0.2 * graph`, multiplied by 1.15 when the candidate's type is in `preferredTypes`, then clamped. Substituting the binary text score gives the exact binding regions:

| Match composition | Semantic value | Passes 0.12 floor |
|---|---|---|
| Any text match (text = 1) | >= 0.30 | always |
| Vector only | 0.5 * v | requires v >= 0.24 |
| Graph only, count 1 | 0.20 * 0.25 = 0.05 | no |
| Graph only, count 2 | 0.20 * 0.50 = 0.10 | no |
| Graph only, count 3 | 0.20 * 0.75 = 0.15 | yes |

Two conclusions follow. The text-rescue branch is **redundant**: any lexical match already clears the semantic floor at 0.30. And since the retriever's vector floor is 0.15 global and 0.20 scoped, the only vector candidates the suppression gate actually rejects are those with similarity in `[0.15, 0.24)` globally or `[0.20, 0.24)` in scope, with no text or graph support. Graph-only candidates require at least three graph connections to survive.

Chitchat always suppresses. Abstract queries and broad-recall queries bypass the floor entirely, which is what allows overview memories with zero lexical overlap to be injected for questions like "what is the main contribution".

### 6.6 The chat route short-circuit

`api/chat.routes.ts` tests two regular expressions before any retrieval:

```
GREETING_RE   matched against messages of length <= 48
IDENTITY_RE   matched against messages of length <= 60
```

A match takes a fast path that skips query analysis, document resolution, retrieval, assembly, and reinforcement entirely. It returns `intent: "chitchat"`, `specificity: 0`, empty memory arrays, and `budgetMax: CONTEXT_BUDGET_DEFAULT`, a local constant hardcoded to 20 rather than read from `config.memory.maxContextMemories`. Both messages are still passed to asynchronous ingestion. Small talk never reinforces any memory.

## 7. Context budget allocation

### 7.1 Budget computation

`memory/forgetting-budget.ts`:

```
base = config.memory.maxContextMemories   (20)

specificity > 0.8  ->  ceil(20 * 0.6) = 12
specificity > 0.5  ->  ceil(20 * 0.8) = 16
otherwise          ->  20

budget = clamp(adjusted, 1, numCandidates)
budget = 0 if numCandidates == 0
```

Higher specificity yields a **smaller** budget. The rationale is that a narrow query has fewer genuinely relevant memories, so injecting the full 20 would dilute the context. The retriever's 20-result cap means `numCandidates <= 20` always, so the clamp upper bound rarely binds.

### 7.2 The relevance floor is effectively inert

`MIN_SELECT_RELEVANCE = 0.015` drops candidates whose normalized relevance falls below it. Given the scale-invariant normalization of section 5.3, the minimum normalized value for a batch of n candidates with `range >= 0.1` is bounded below by `exp(-1) / sum(exp(-x_i))`.

For 20 candidates with raw scores evenly spread across the range, the sum is approximately `20 * 0.632 = 12.64`, giving a minimum of `0.3679 / 12.64 = 0.0291`. For a skewed batch where one candidate dominates and 19 cluster at the bottom, the sum is approximately `1 + 19 * 0.3679 = 7.99`, giving tail values of `0.046`. Both exceed 0.015.

The floor would begin to bind at roughly 43 or more uniformly distributed candidates. Since the retriever caps at 20, **the relevance floor never rejects a candidate in the live path**. It is defensive code against a candidate volume the pipeline does not produce.

### 7.3 Source diversity is enforced twice with different bounds

**Inside the budget.** `enforceBudget` caps any single source at `ceil(budget * 0.6)`, but only activates the cap once `selected.length > minTypeDiversity` (2). The first three selections are unconstrained.

| Budget | Budget cap `ceil(0.6b)` | Assembler cap `floor(0.6b)` |
|---|---|---|
| 20 | 12 | 12 |
| 16 | 10 | 9 |
| 12 | 8 | 7 |

**Inside the assembler.** `applyDiversityConstraint` re-applies a cap at `floor(budgetSize * 0.6)`, skipping entirely when `items.length <= 2`. Items exceeding the cap are deferred, then **backfilled** into remaining slots:

```ts
const remainingSlots = budgetSize - selected.length;
if (remainingSlots > 0 && deferred.length > 0) {
  for (let i = 0; i < Math.min(remainingSlots, deferred.length); i++) {
    selected.push(deferred[i]);
  }
}
```

The backfill reintroduces same-source items beyond the cap whenever the cap prevented the budget from filling. The effective source cap is therefore **soft**: it holds only when enough distinct-source candidates exist to fill the budget without backfill. For budgets 16 and 12 the assembler is stricter than the budget module by one slot, and the two passes disagree on the bound.

### 7.4 Type diversity swap

`ensureTypeDiversity` activates when fewer than two distinct concept types are present and at least two items are selected. `findDominatedType` returns a type whose share exceeds 0.7. The **last** dominated-type item in the selection is swapped for the **first** remaining candidate of a different type, then the selection is re-sorted by relevance.

The swap is unconditional on relevance: a high-relevance fact can be displaced by a low-relevance entity purely to satisfy type diversity. Only one swap occurs, so a selection of 12 facts becomes 11 facts plus one other type, which still satisfies the two-type minimum but remains 92 percent dominated.

### 7.5 Assembly ordering and output

After budget enforcement and diversity, `sortByRank` orders by the `rank` field ascending, falling back to relevance descending. Rank originates from the scorer's sorted position, so the final context block is ordered by original score rank, not by the post-diversity relevance order.

The context block formats each memory as:

```
(rank) [TYPE] label: definition [strength: NN%] [source: name] [connection: 0.NN] [linked to current document]
```

Strength is rendered as `Math.round(strength * 100)`, so the model sees the recomputed strength as an integer percentage. The block is bounded by `=== RETRIEVED MEMORIES FROM THE USER'S KNOWLEDGE BASE ===` and `=== END OF CANDIDATE MEMORIES ===`.

### 7.6 Assembler timings are not measurements

```ts
const start = Date.now();
// ... suppression gate ...
const retrievalMs = Date.now() - start;
const scoringMs = Date.now() - start;
```

Both fields are elapsed time since the assembler was entered, measured at the same point. Neither measures retrieval or scoring, which happened before the assembler was called. Both report approximately zero.

The chat route measures independently and correctly: `retrievalMs` around the `retriever.retrieve` call, `assemblyMs` around `assembler.assemble`. The API response's `processingStats.context` uses the route-level values, so the misleading assembler timings do not reach the client. They remain in the returned `ContextAssemblyResult.timings` object.

### 7.7 Available memories and totals

The route surfaces `availableMemories` as scored candidates minus injected ids, sliced to `AVAILABLE_MEMORIES_LIMIT = 8`, with ranks continuing from `injectedMemories.length + 1`. `totalMemories` is set to `contextBlock.totalCandidates`, the full scored count, not the sum of injected and available. The helper `buildChatResponse` in `models/message.model.ts` computes `totalMemories` as that sum, but the route does not use the helper. The two definitions of the same field disagree.

## 8. Decay scan runtime

### 8.1 The scan

`DecayEngine.runDecayScan()`:

```ts
const rows = await queryMany<BucketRow>("SELECT * FROM buckets");
for (const row of rows) {
  const previousStrength = Number(row.strength);
  const daysSinceAccess = (now - new Date(row.last_accessed).getTime()) / 86400000;
  const currentStrength = computeStrength(previousStrength, Number(row.decay_rate), daysSinceAccess);
  if (Math.abs(currentStrength - previousStrength) < 0.001) continue;
  await query("UPDATE buckets SET strength = $1 WHERE bucket_id = $2", [currentStrength, row.bucket_id]);
  if (categorize(previousStrength) !== categorize(currentStrength)) crossings.push({ ... });
}
```

Characteristics:

- **Global.** No user filter. Every tenant's buckets are scanned in one pass.
- **Unpaginated.** `SELECT *` materializes the full table in process memory.
- **Row-at-a-time writes.** One UPDATE per changed bucket, sequential, awaited.
- **Rate from the stored column**, not recomputed from importance.
- **Not transactional.** Each UPDATE is independent. A failure on one bucket is logged at debug level and the loop continues, leaving a partially applied scan.
- **Idempotent within a tick.** Re-running immediately produces near-zero deltas because `last_accessed` is unchanged and strength was just materialized, so the skip gate suppresses most writes.

Cost is O(N) reads plus O(changed) writes. At the 10K to 1M bucket envelope the table read and the per-row write round trips are the dominant cost, and the write count approaches N when the scan interval exceeds the time needed to accumulate 0.001 of change (section 2.4).

### 8.2 Crossing detection

A crossing is recorded only when `categorize(previous) !== categorize(current)`, and only for buckets that passed the skip gate. The recorded `crossedThreshold` is the **destination** category, not the boundary that was crossed.

`direction` is computed as `currentStrength < previousStrength ? "down" : "up"`. Under valid data this is always `"down"`. `computeStrength` returns the initial value unchanged when `days <= 0` (delta zero, skipped) and a strictly smaller value when `days > 0` and `r > 0`. The `"up"` branch is reachable only with a negative stored `decay_rate`, which no write path produces. It is dead code.

Crossings are returned to the caller and logged. **Nothing consumes them.** `Scanner.runDecayScan` returns the array; `Scanner.runFullScan` embeds it in the summary; the cron endpoint discards the return value entirely and responds `{ ok: true }`. No notification, persistence, or downstream action is triggered by a crossing.

### 8.3 Scheduling reality

The repository establishes no live decay schedule. Root `vercel.json` is `{}`. The three cron handlers (`api/cron/decay-scan.ts`, `reminders.ts`, `sandbox-sweep.ts`) are invocable HTTP endpoints with no schedule declaration in the repo. The SAM template declares `rate(6 hours)` for decay and `rate(4 hours)` for reminder, but that stack is not the deployed path and references a `functions/auth` directory that does not exist.

The only in-repo invocation is the manual script `npm run decay-scan` (`src/scripts/run-decay-scan.ts`). Any periodic execution is configured outside the repository.

The decay and reminder cron endpoints have **no authentication**. Only `sandbox-sweep` checks an optional `CRON_SECRET` bearer token, and only when that variable is set.

### 8.4 Scanner orchestration and summary defects

`Scanner.runFullScan(userId?)` runs four phases sequentially: decay, strength, reminders, cleanup. Each phase catches its own errors and returns a zero-valued result on failure, so a partial scan reports success.

The summary hardcodes `decay.bucketsScanned: 0` even though `runDecayScan` logs the true count. The scanned-bucket metric is always zero in the returned structure.

`runCleanupScan` calls `relationshipStore.cleanupOrphaned()`, which deletes relationships whose UUID endpoints are absent from `buckets` or whose canonical endpoints are absent when the UUID is null. This is the only garbage collection in the memory subsystem.

`Scanner.runReminderScan(userId?)` calls `scanForCriticalMemories()` with **no argument**, so the scan inside the scanner is always global. If `userId` is absent it returns `{ criticalCount, reminderGenerated: false }` without generating anything. Generation requires a userId, which the cron path never supplies.

## 9. Reminder scheduling and triggering

### 9.1 The scan predicate

`ReminderEngine.scanForCriticalMemories(userId?)`:

```sql
-- user-scoped when userId passes /^[0-9a-f-]{36}$/i
SELECT * FROM buckets WHERE importance >= $1 AND user_id = $2::uuid
-- otherwise global
SELECT * FROM buckets WHERE importance >= $1
```

`$1` is `config.reminder.minImportance`, default 7. For each row it computes strength via `getCurrentStrength`, which uses the **stored** `decay_rate`, then categorizes and keeps entries in `critical` **or** `forgotten`. Results sort by importance descending, then strength ascending, so the most important and most faded memory leads.

The UUID guard here is the loose 36-character pattern, not the strict version-and-variant pattern used elsewhere. A malformed but correctly shaped identifier passes this guard and reaches the SQL cast.

The scan is a filtered full-table read with O(N) computation. The `idx_buckets_importance` index on `(importance DESC)` can serve the range predicate, but the query selects `*` and computes per row, so the index provides limited benefit.

### 9.2 Generation is client-driven, not cron-driven

The only code path that generates a reminder is `ReminderEngine.checkAndGenerate(userId)`. Its sole caller in the reviewed surface is:

```
GET /api/reminders/check   ->   reminderEngine.checkAndGenerate(req.userId)
```

The frontend polls this endpoint every `REMINDER_POLL_INTERVAL_MS = 60000`. The cron endpoint calls `scanner.runReminderScan()` with no userId, which returns counts and never generates.

**Reminders are produced by an active client polling once per minute, not by a background schedule.** A user with no open session generates no reminders regardless of how far their memories decay. The cron reminder endpoint is a counter, not a dispatcher.

### 9.3 Rate limiting and the dismissal bypass

`checkAndGenerate`:

1. Scan for critical memories. If none, return `emptyReminderCheck()`.
2. Fetch active reminders: `WHERE user_id = $1 AND dismissed = false ORDER BY created_at DESC`.
3. If the newest active reminder is younger than `config.reminder.checkIntervalHours` (24), return that existing reminder with the current `criticalCount`.
4. Otherwise generate a new reminder.

The window is enforced against the newest **non-dismissed** reminder. Dismissing every active reminder removes the rate-limit reference entirely, so the next poll generates a fresh reminder immediately. **Dismissal bypasses the 24-hour window.** A client that dismisses on receipt can generate one reminder per poll interval indefinitely.

The query filters on `user_id` and `dismissed` and sorts by `created_at DESC`. The available indexes are `(user_id)`, `(dismissed)`, and `(created_at DESC)` separately. No composite covers all three, so the sort is not index-ordered.

### 9.4 Generation and message construction

`generateReminder` slices the critical list to `config.reminder.maxTopicsShown` (5), builds a `Reminder` through `createReminder`, serializes the memory array to JSONB, and inserts with a `uuidv4()` identifier.

`buildReminderMessage` takes the first five canonical names, joins them with commas and a trailing "and", and reports `count = memories.length`. Because the array was already sliced to five, **the count in the message text is at most 5**, never the true critical total. The API returns the real total separately as `criticalCount`, so the message understates the situation while the numeric field is accurate.

`createdAt` is set by `createReminder` to `new Date()` in application time, while the database column defaults to `now()`. The insert does not supply `created_at`, so the stored timestamp is database time and the returned object carries application time. Under clock skew the rate-limit comparison uses the database value read back on the next call, so the limiter is consistent, but the returned object and the stored row can differ.

The `memories` JSONB column is a **snapshot**, not a reference. There is no foreign key to `buckets`. Deleting a memory leaves the reminder's snapshot intact, and `deserializeReminderMemories` filters only on the presence of string `bucketId` and `canonical` fields, not on existence. A reminder can therefore point at deleted memories indefinitely.

### 9.5 Actions

`takeAction(reminderId, action)` validates against `["keep_active", "archive", "boost"]` and executes:

```sql
UPDATE reminders SET action_taken = $1, dismissed = true WHERE reminder_id = $2
```

Only `boost` has any effect on memory state, through the defective `onAccess(bucketId, Date.now())` call of section 3.4. `keep_active` and `archive` **do not modify strength, tier, decay rate, or any bucket field**. Both merely record a label and dismiss the reminder. Despite its name, `keep_active` does not keep a memory active; the memory continues decaying on its existing curve.

The route requires `body.bucketIds` to be an array for the boost to do anything. If the client omits it, the action is recorded as `boost` and no strength changes occur.

### 9.6 Authorization gaps in reminder and contradiction writes

Three mutations filter only by primary key, with no user predicate:

```sql
UPDATE reminders SET dismissed = true WHERE reminder_id = $1
UPDATE reminders SET action_taken = $1, dismissed = true WHERE reminder_id = $2
UPDATE contradictions SET resolved = true WHERE contradiction_id = $1
```

The routes apply `authMiddleware` but pass only the identifier from the path parameter. Any authenticated user who obtains another tenant's reminder or contradiction UUID can dismiss, act on, or resolve it. The boost path additionally calls `onAccess`, whose UPDATE is also unscoped, allowing a cross-tenant strength write to 1.0.

Read paths are correctly scoped: `getActiveReminders`, `getAllReminders`, and `getUnresolvedContradictions` all filter by `user_id`.

## 10. Contradiction detection and resolution

### 10.1 Producer reachability

`ReminderEngine.checkForContradictions(newLabel, newDefinition, existingBuckets)` and `storeContradiction(contradiction, userId)` are the only detection and persistence entry points. Within the reviewed surface there is **no caller**: not the chat route, not the retriever, not the bucket store, not the reminder engine's own generation path, and not the reminder routes. The reminder routes only read unresolved contradictions and resolve them by id.

The ingestion pipeline modules were outside this review's file set, so the register records this as "no producer in the reviewed surface" rather than asserting the method is never invoked anywhere. What is established is that no memory-access or chat path produces contradictions, and the read and resolve endpoints exist against a table that those paths never populate.

### 10.2 Label matching

```ts
const normalizedNew = newLabel.toLowerCase().trim();
for (const bucket of existingBuckets) {
  const normalizedExisting = bucket.canonical.toLowerCase().trim();
  if (normalizedExisting !== normalizedNew) continue;
  ...
}
```

Matching is exact equality on lowercased, trimmed canonical labels. It does **not** use `normalizeKey`. Two labels that the deduplication layer treats as the same memory, such as "Conditional Memory Module" and "Conditional Memory", are not compared for contradiction because their canonical strings differ. Contradiction detection operates on a strictly narrower equivalence class than bucket merging.

Both definitions must be non-empty; a null on either side skips the pair.

### 10.3 The negation algorithm

`detectContradiction(existingDefinition, newDefinition)`:

1. Lowercase both. If identical, return false.
2. Iterate eleven negation pairs: `is/is not`, `can/cannot`, `does/does not`, `will/will not`, `should/should not`, `always/never`, `increases/decreases`, `enables/disables`, `true/false`, `correct/incorrect`, `valid/invalid`.
3. For each pair compute four substring containment flags and return true on the first pair satisfying `(existingHasPositive && newHasNegative) || (existingHasNegative && newHasPositive)`.

This is lexical containment, not semantic analysis. It has no notion of scope, subject, or clause boundary.

### 10.4 Structural false positives

For six of the eleven pairs the negative form **contains** the positive form as a substring: `cannot` contains `can`, `is not` contains `is`, `does not` contains `does`, `will not` contains `will`, `should not` contains `should`, `incorrect` contains `correct`, `invalid` contains `valid`.

Consequently `existingHasPositive` is true whenever `existingHasNegative` is true for those pairs. Two definitions that **agree** on a negation therefore trigger a contradiction:

```
existing: "The module cannot cache results"
new:      "It cannot cache results"

pair can/cannot:
  existingHasPositive("can")    = true   (substring of "cannot")
  newHasNegative("cannot")      = true
  -> returns true
```

Both statements assert the same thing. The detector flags them as conflicting. Any pair of non-identical definitions where one contains a negated form and the other contains the same negated form produces a false positive. The identical-definition short circuit removes only exact duplicates, so paraphrased agreement is precisely the case that fails.

The algorithm also cannot distinguish subject scope. "The cache is fast" versus "The index is not fast" concerns different subjects but matches on `is/is not`.

### 10.5 Persistence and resolution

`storeContradiction` inserts a `uuidv4()` identifier with the supplied `userId`, the matched `existingBucketId`, the new definition as `new_information`, and a `conflict_description` built from 100-character truncations of both definitions.

There is **no deduplication**. No unique constraint exists on `(user_id, existing_bucket_id, new_information)`, and the method performs no existence check. Repeated ingestion of the same conflicting pair inserts a new row each time.

`contradictions.existing_bucket_id` is the only advisory-table foreign key into `buckets`, with `ON DELETE CASCADE`. Deleting the memory removes its contradictions. The `new_information` text is a copy, so the conflicting claim survives even if its source document is deleted.

`resolveContradiction` sets `resolved = true` by id with no user predicate (section 9.6). Resolution is a flag flip; it does not modify the bucket, its definition, its strength, or its relationships. There is no merge, no supersede, and no confidence adjustment. The conflicting information remains stored as text on the contradiction row and, if it was ingested, as a bucket item on the memory itself.

## 11. Consolidated lifecycle

```
creation
  strength = 0.5, access_count = 1, last_accessed = now()
  decay_rate = getDecayRate(importance)        [0.10 | 0.15 | 0.20]
      |
      v
decay (continuous, computed on read)
  s(t) = stored * (1 - r)^t
  three rate resolutions disagree at importance 4 and after merges
      |
      +-- merge (ingestion) -----> SQL refresh, no rounding, reaches 1.0
      +-- injection (chat) ------> JS refresh, round4, absorbs at 0.9999
      +-- boost action ----------> saturates to exactly 1.0 via Date.now() defect
      |
      v
tier assignment (computed strength)
  [0.7,1.0] strong   [0.4,0.7) fading   [0.1,0.4) critical   [0,0.1) forgotten
      |
      +-- unscoped retrieval: forgotten excluded
      +-- scoped retrieval:   forgotten NOT excluded
      +-- graph expansion:    no strength predicate
      +-- reminder scan:      critical AND forgotten selected, importance >= 7
      +-- knowledge base count: no strength predicate
      |
      v
materialization (decay scan, global, unpaginated, per-row UPDATE)
  skip when |delta| < 0.001
  crossings recorded, returned, and discarded by every caller
      |
      v
reminder generation (client poll only, 60 s)
  24 h window against newest non-dismissed reminder
  dismissal clears the window
  actions: boost saturates strength; keep_active and archive are no-ops
```

No cold-storage transition, no reactivation, and no strength reset on retrieval exist in the reviewed implementation.

## 12. Defect and divergence register

| Item | Location | Effect |
|---|---|---|
| Importance 4 rate mismatch | `decay.ts#getDecayRate` vs `retriever.ts` | Lowest accepted importance decays at 0.20 in scan, 0.15 in retrieval |
| Stale `decay_rate` after merge | `bucket-store.ts#mergeIntoBucket` | Stored rate never recomputed; scan and retrieval diverge further as importance rises |
| `CRITICAL_THRESHOLD` unused | `decay.ts#categorize` | Configured 0.4 has no effect; critical floor is `forgottenThreshold` |
| Overlapping SQL tier bands | `bucket-store.ts#countByCategory` | `[0.1,0.4)` counted as both fading and critical; totals exceed bucket count |
| SQL counts read stored strength | same | Counts skew stronger than computed classification between scans |
| JS reinforcement absorbs at 0.9999 | `decay.ts#refreshStrength` | Four-decimal rounding prevents reaching 1.0; SQL merge path can |
| Boost passes `Date.now()` as strength | `reminders.routes.ts` | Every boost saturates to exactly 1.0 regardless of prior value |
| `keep_active` and `archive` are no-ops | `reminder-engine.ts#takeAction` | Labels imply memory effects that do not occur |
| Forgotten filter scope-asymmetric | `retriever.ts` | Forgotten memories retrievable in document scope, invisible globally |
| High-importance fallback uses stored strength | `retriever.ts` | Stale-strong buckets re-enter the candidate pool |
| Connectivity bonuses applied twice | `retriever.ts` + `scorer.ts` | +0.1 and +0.05 counted in both aggregate and scorer |
| `significance` aliased to `definition` | `retriever.ts` | Significance boost is a definition-length bonus |
| Best item: longest vs newest | `retriever.ts` vs `bucket-store.ts#getDefinition` | Chat context and detail API show different definitions |
| Normalization scale-invariant above range 0.1 | `scorer.ts` | Absolute score spread discarded; distribution shape fixed |
| `tieBreakThreshold` unused | `scorer.ts` | Configured 0.05 never read; rank is sorted position |
| Relevance floor inert at n <= 20 | `forgetting-budget.ts` | 0.015 threshold cannot bind given the retriever's 20 cap |
| Source cap enforced twice, different bounds | budget `ceil` vs assembler `floor` | Disagree at budgets 12 and 16; assembler backfill softens the cap |
| Assembler timings measure nothing | `assembler.ts` | `retrievalMs` and `scoringMs` both approximately zero |
| `totalMemories` definitions disagree | route vs `message.model.ts` | Route uses candidate count; helper uses injected plus available |
| `CONTEXT_BUDGET_DEFAULT` hardcoded | `chat.routes.ts` | Small-talk response reports 20 regardless of config |
| Crossing direction `"up"` unreachable | `decay.ts#runDecayScan` | Dead branch under valid data |
| Crossings discarded | scanner and cron callers | Detection produces no downstream action |
| `bucketsScanned` hardcoded 0 | `scanner.ts#runFullScan` | Summary always reports zero scanned |
| `getScanStatus` fabricates timestamps | `scanner.ts` | Full-table scan executed to return `new Date()` three times |
| Cron generates no reminders | `api/cron/reminders.ts` | No userId passed; generation is client-poll only |
| Dismissal bypasses 24 h window | `reminder-engine.ts#checkAndGenerate` | Dismissing all active reminders enables immediate regeneration |
| Reminder message count capped at 5 | `reminder.model.ts#buildReminderMessage` | Message understates true critical total |
| Unscoped reminder and contradiction writes | `reminder-engine.ts`, routes | Cross-tenant dismiss, action, and resolve by identifier |
| Contradiction substring false positives | `reminder-engine.ts#detectContradiction` | Agreeing negations flagged as conflicting for 6 of 11 pairs |
| Contradiction label match ignores `normalizeKey` | same | Merged-equivalent labels never compared |
| No contradiction deduplication | `storeContradiction`, schema | Repeated ingestion inserts duplicate rows |
| No producer in reviewed surface | `checkForContradictions` | Read and resolve endpoints exist against an unpopulated table |
| `strengthenCoAccess` uninvoked in chat | `chat.routes.ts` | Co-access confidence reinforcement present but not called |
| `message_count` undercounts | `chat.routes.ts` | One activity increment per turn, two messages stored |
| Conversation ingestion is per message | `chat.routes.ts` | `ingestMessageAsync` fires immediately for both messages, not on session end |
| No cold tier or reactivation | entire reviewed surface | Forgotten is a read filter; no archival or strength reset exists |
| Decay and reminder crons unauthenticated | `api/cron/*` | Only `sandbox-sweep` checks an optional bearer token |