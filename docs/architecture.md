# ContextOS — System Architecture

## 1. Deployment topology

### 1.1 Live path

The deployed system consists of four execution contexts sharing one CockroachDB cluster as the sole durable state store.

**Frontend — Vercel static SPA.** `frontend/vercel.json` declares `framework: vite`, `buildCommand: npm run build`, `outputDirectory: dist`, and a catch-all rewrite `/(.*) → /index.html`. The React 18 / Vite bundle is a client-rendered SPA; all routing (`/cortex`, `/dive`, `/archive`, `/settings`, `/onboarding`, `/login`, `/signup`) resolves client-side via `react-router-dom`. In development, `frontend/vite.config.ts` proxies `/api` to `http://localhost:3001`. The frontend holds no server state; it polls the backend at fixed intervals (`JOB_POLL_INTERVAL_MS = 3000`, `REMINDER_POLL_INTERVAL_MS = 60000`, `STATS_REFRESH_INTERVAL_MS = 30000` in `frontend/src/constants.ts`) and mirrors backend decay thresholds and the 20-memory budget as display constants.

**Backend — Vercel serverless function wrapping Express.** `backend/vercel.json` rewrites `/api/(.*) → /api`, funneling every API request into the single function entry at `backend/api/index.ts`. That module exports `config = { maxDuration: 60 }` and a default handler that awaits a module-level readiness promise before delegating to the Express app. The entire Express application — middleware stack, ten route groups, error handler — runs inside one Vercel function invocation. There is no per-route function decomposition on the live path.

**Document worker — GitHub Actions cron.** `.github/workflows/worker.yml` schedules `*/5 * * * *` (plus `workflow_dispatch`), runs on `ubuntu-latest` with a 15-minute job timeout, Node 20, `npm ci` in `backend/`, and executes `npx ts-node --transpile-only src/worker.ts --single-run`. The workflow pins `AI_EXTRACTION_MODEL=sambanova://Meta-Llama-3.3-70B-Instruct` and `EMBEDDING_CONCURRENCY=8`, and enables the shared sandbox (`SANDBOX_SHARED_ENABLED=true`). This is the only component that drains the document processing queue. The API enqueues; the worker executes. The two never share process memory.

**Lifecycle crons — Vercel function endpoints.** `backend/api/cron/decay-scan.ts`, `reminders.ts`, and `sandbox-sweep.ts` are independently invocable HTTP endpoints. `decay-scan` and `reminders` call `initializeDependencies()` then `getDependencies().scanner.runDecayScan()` / `runReminderScan()`. `sandbox-sweep` deletes expired sandbox users. No cron schedule is declared in the repository's root `vercel.json` (which is `{}`); scheduling for these endpoints is configured outside the repo. The root `{}` exists because frontend and backend are two separate Vercel projects, each with its own root directory and config.

**CockroachDB.** One cluster serves as relational store, vector store (native `VECTOR(1024)` columns plus a distributed vector index), and graph store (the `relationships` table). There is no separate vector database, graph database, cache server, or message broker on the live path. The processing queue is a table (`processing_jobs`); uploaded file bytes live in a table (`uploaded_files.content_base64`); the embedding cache is process-local.

### 1.2 Standalone runtime

`backend/src/index.ts` provides a long-lived server mode: `initPool()` → `healthCheck()` (throws on failure) → `initializeDependencies()` → `app.listen(config.server.port)`. SIGTERM/SIGINT trigger `server.close()` → `closePool()` → `exit(0)`. This mode is used for local development (`npm run dev` via `ts-node-dev`) and is the only mode that runs `initDatabase()` eagerly at boot. The worker also runs standalone (`--loop` mode, `WORKER_POLL_INTERVAL_MS` default 3000) but the deployed workflow uses `--single-run`.

### 1.3 Alternative AWS SAM stack (not the deployed path)

`backend/infrastructure/template.yaml` defines a complete alternate deployment: API Gateway with a JWT Lambda authorizer, six Lambda functions (`ingest`, `retrieve`, `inject`, `process`, `decay`, `reminder`), two S3 buckets (storage + backups, versioned, AES256, lifecycle rules), an SQS processing queue (visibility 180s, redrive `maxReceiveCount: 3`) with a DLQ (14-day retention, KMS), EventBridge schedules (`decay` at `rate(6 hours)`, `reminder` at `rate(4 hours)`), and API throttling (50 rps / 100 burst). `deploy.sh` compiles handlers, copies shared `dist/` modules into each function package, zips, packages via `cloudformation package`, and deploys through a change set.

This stack is not live and has known defects: `AuthFunction` references `CodeUri: functions/auth`, which does not exist in the tree; the `EmbeddingDimension` parameter defaults to **1536** while the live schema and config use **1024**; the Lambda handlers re-implement ingestion/retrieval inline against Bedrock only, bypassing the multi-provider router, the extraction quality gates, and the correlation engine. The Lambda `retrieve` handler is a simpler retrieval variant: vector search filters similarity > 0.3, text search scores by rank decay `1 − (i/n)·0.5`, and the two are merged additively — no graph traversal, no strength/recency scoring, no forgetting budget. Treat this stack as an experimental parallel implementation, not the system of record.

## 2. Backend runtime mechanics

### 2.1 Express composition

`backend/src/app.ts` builds the app in fixed order:

1. `helmet()` — security headers.
2. `cors` — single origin from `config.cors.frontendUrl`, `credentials: true`, methods GET/POST/PUT/PATCH/DELETE/OPTIONS, allowed headers `Content-Type, Authorization`, `maxAge: 86400`.
3. `express.json` and `express.urlencoded`, both capped at **10 MB**.
4. A request-timing middleware that wraps `res.end` and logs a warning when a request exceeds **5000 ms**.
5. Route mounts: `/api/health`, `/api/chat`, `/api/memories`, `/api/sessions`, `/api/documents`, `/api/reminders`, `/api/settings`, `/api/users`, `/api/export`, `/api/demo`.
6. A 404 JSON fallback.
7. A terminal error handler: status `err.statusCode || 500`; ≥500 logs full stack and returns a generic `"Internal server error"`; <500 logs a warning and returns `err.message`. `detail` and `stack` are included only when `NODE_ENV !== production`.

There is no rate limiting, no request ID propagation, and no body compression in the Express layer.

### 2.2 Vercel adapter lifecycle

`backend/api/index.ts` implements a lazy singleton readiness gate:

```ts
let ready: Promise<void> | null = null;
function ensureReady() {
  if (!ready) {
    ready = (async () => {
      initPool();
      if (!process.env.VERCEL) await initDatabase();
      initializeDependencies();
    })();
  }
  return ready;
}
void ensureReady();
```

The promise is created once per function instance and reused across warm invocations. Schema initialization is deliberately skipped on Vercel to avoid a 2–3 s cold-start penalty; the schema is provisioned by `npm run db:init` out-of-band. If readiness rejects, the handler returns 503. Because `ready` is module-scoped, a failed initialization poisons that instance until it is recycled — there is no retry of the readiness promise itself.

### 2.3 Dependency initialization and singletons

`initializeDependencies()` (in `src/api/dependencies.ts`) wires the object graph: ingestion pipeline, scanner, stores, provider registry. Every subsystem also exposes a module-level singleton getter (`getScorer()`, `getAssembler()`, `getDecayEngine()`, `getStrengthTracker()`, `getForgettingBudget()`, `getReminderEngine()`, `getScanner()`, `getExtractor()`, `getRelationshipMapper()`, `getEmbeddingGenerator()`). All singletons are instance-local. On Vercel, concurrent instances do not share the embedding cache, provider cooldown state, or pool. The database is the only coordination point.

## 3. Configuration system

`backend/src/config.ts` defines a single Zod schema over `process.env`, parsed once at module load with `safeParse`. On failure it prints `fieldErrors` and calls `process.exit(1)` — fail-fast, no partial config. Numbers use `z.coerce.number()`; booleans are strings transformed via `["true","1","yes"]` membership (Bedrock's `BEDROCK_ENABLED` uses the inverse: anything except `"false"` is true). Provider aliases are normalized (`gemini|googleai|google-ai → google`, `nim|nvidia-nim → nvidia`, `samba|samba-nova → sambanova`).

Key defaults: port 3001; JWT 24 h access / 7 d refresh, secret minimum 32 chars with a dev default; bcrypt 12 rounds; sandbox TTL 60 min; pool max 20; statement timeout 30 000 ms; embedding dimension 1024, concurrency 4, text cap 8000; context budget 20; chunk targets 150–250 tokens; single-call document threshold 200 000 tokens; extraction section cap 8000 chars, single-call char threshold 6000, max 20 sections, min section 500 chars, section concurrency 2; max 80 concepts/document, min importance 4, max 4 related/concept, 40 existing memories injected into the prompt; decay rates 0.10/0.15/0.20; thresholds 0.7/0.4/0.1; retain/boost 0.7/0.3; scorer weights 0.45/0.30/0.25, recency factor 0.1, connectivity weight 0.12; reminder interval 24 h, min importance 7, max 5 topics; relationship cross-chunk confidence 0.7, similarity window 0.6–0.99; correlation min 0.7 / strong 0.8, max 5 links/concept, 150 edges/document, top-10 documents; AI provider cooldown 45 000 ms, max retries 1, retry delay 700 ms, request timeout 90 000 ms.

**Provider resolution.** `providerDefinitions` marks a provider enabled only if its flag is true *and* credentials exist (Bedrock requires both AWS keys). `preferredProviderOrder` is `google, sambanova, mistral, groq, nvidia, bedrock, ollama`. `defaultProvider` = requested `AI_DEFAULT_PROVIDER` if available, else first available, else `bedrock`. `fallbackProviders` = requested list intersected with available minus default, else all available minus default.

**Model URIs.** `buildModelUri` produces `provider://modelId`, with `bedrock://modelId?region=X` for Bedrock. Per-task resolution: `AI_CHAT_MODEL` → first available provider's chat model → Bedrock chat URI; extraction falls back to the resolved chat model; embedding falls back to the Bedrock Titan URI. `parseModelUri` (in `agent/ai-provider.ts`) reverses this, treating bare ARNs and `inference-profile` strings as Bedrock, and parsing `region`, `endpoint`, `dimensions`, `label` query params.

**Dual definition systems.** A second provider-definition path exists in `agent/provider-config.ts` (`getCloudProviderDefinitions`), covering only the five OpenAI-compatible/cloud providers (google, groq, sambanova, mistral, nvidia), reading env directly with *different* defaults (timeout 60 000, retries 2, delay 500). `provider-registry.ts` builds `GoogleProvider` for google and `OpenAICompatibleProvider` for the rest, and its `getProviderOrder` uses cloud order `google, groq, sambanova, mistral, nvidia` — a different ordering than `config.ts`. The two systems coexist; this is a known duplication (see §12).

## 4. Data layer

### 4.1 Pool and retry classification

`backend/src/database.ts` maintains one `pg.Pool`. `clampPoolMax` bounds connections to **10–20** (fallback 15); timeouts are clamped (idle 10–60 s, connect 15–30 s, statement/query 10–60 s). `application_name: contextos-backend`, `keepAlive: true`. Both `statement_timeout` and `query_timeout` are set from the same config value.

`withRetry` wraps every query and transaction: up to **3 retries** (4 attempts), delay `100·2^attempt + rand(0–50)` ms. Retry classification is two-tier:

- **Transient SQLSTATE codes** (retry): `40001` (serialization failure — the CockroachDB retry signal), `40003`, `08001/08003/08004/08006/08007`, `57P01–57P04`, `XX000`.
- **Message patterns**: non-retryable patterns (`syntax error`, `does not exist`, `constraint`, `duplicate key`, `unique`, `invalid`, `permission denied`, `column`, `relation`, `type`) short-circuit to false; otherwise transient patterns (`timeout`, `connection terminated/refused/reset`, `serialization`, `restart`, `retry`, `ambiguous`, `network`, `socket`, `ECONNRESET`, `ETIMEDOUT`) trigger retry.

`query()` measures duration and warns above **1000 ms**, logging a masked preview: vector literals ≥80 chars are replaced with `[vector]`, whitespace collapsed, truncated to 200 chars. `queryOne`/`queryMany` are row-shape wrappers. `getPoolStats` exposes total/idle/waiting counts.

### 4.2 Transactions

`withTransaction` acquires a client, issues BEGIN, runs the callback, COMMITs, and ROLLBACKs on error — the *entire transaction* is inside `withRetry`, so a serialization failure replays the whole unit, which is the correct client-side retry pattern for CockroachDB's serializable isolation. `withClient` provides a checked-out client with guaranteed release. `executeInTransaction` runs a statement list sequentially on one client.

### 4.3 Schema initialization

`initDatabase()` first checks `information_schema.tables` for `users`; if present it skips all DDL and only ensures the vector index. Otherwise it reads `src/scripts/init-db.sql`, splits on `;`, filters comment-prefixed fragments, and executes each statement, treating `already exists`/`duplicate` errors as skips and anything else as fatal. The split is naive — safe only because the schema contains no procedural bodies with embedded semicolons. `initializeVectorIndex()` runs `CREATE VECTOR INDEX IF NOT EXISTS idx_embeddings_vector ON embeddings (vector)`; failure logs a warning that search may degrade to brute force. `scripts/init-db.ts` is the out-of-band runner with per-statement reporting and a `verifySchema` pass.

### 4.4 Schema design

Thirteen tables are defined in `init-db.sql`; a fourteenth (`uploaded_files`) is referenced by the worker but created outside this file.

- **users** — unique email index; sandbox columns (`is_sandbox`, `expires_at`, `upload_count`) added via ALTER; partial index on `(is_sandbox, expires_at) WHERE is_sandbox = true` for the sweep.
- **sessions / messages** — FK cascade to users/sessions; indexes on `session_id`, `updated_at DESC`, `timestamp DESC`.
- **raw_chunks** — `message_id` nullable (dropped NOT NULL via ALTER) plus `document_id`, with partial indexes on each; this is the raw-text fallback store.
- **buckets** — the memory unit. `canonical`, `normalized`, `strength` (default 0.5), `importance` (default 5), `concept_type`, `decay_rate` (default 0.15), `access_count` (default 1), `last_accessed`. `user_id`/`document_id` added via ALTER with FKs. Deduplication is enforced by two partial unique indexes: `(user_id, normalized) WHERE user_id IS NOT NULL` and `(normalized) WHERE user_id IS NULL`. Covering indexes (`INCLUDE (bucket_id, user_id)`) accelerate normalized-key lookups without heap fetches. Additional indexes on strength DESC, importance DESC, last_accessed DESC, concept_type, and `(user_id, document_id)`.
- **bucket_items** — source-level evidence rows under a bucket; cascade delete.
- **embeddings** — `VECTOR(1024)`, unique `bucket_id` (one vector per bucket), the distributed vector index.
- **relationships** — dual representation: legacy canonical-string keys (`source_bucket`, `target_bucket`, unique on the triple with `relation_type`) plus optional UUID FK columns (`source_bucket_id`, `target_bucket_id`) added via ALTER, with a `metadata` JSONB column. Backfill UPDATEs resolve UUIDs from canonical labels and propagate `user_id`.
- **documents** — full `content` TEXT, `content_hash` (sha256), `s3_key`, `domain`; partial unique `(user_id, content_hash)` for dedup; indexes on uploaded_at, user_id, domain.
- **reminders / contradictions** — user-scoped, cascade; reminders carry a `memories` JSONB snapshot and `action_taken`.
- **processing_jobs** — the durable queue: `status`, `stage`, `progress`, `message`, `result` JSONB, `error`, `started_at`, `completed_at`; indexes on `(user_id, status)` and `started_at DESC`.
- **document_links** — composite PK `(user_id, source_document_id, target_document_id)`, correlation score and confidence CHECK constraints in [0,1], no-self-link CHECK.

The migration backfills assign orphan buckets/documents to the earliest user and resolve relationship UUIDs — a one-time consolidation from a single-user to a multi-user model. `ALTER TABLE ... ADD CONSTRAINT` statements lack `IF NOT EXISTS`; re-running the full schema would error, which is why the `users`-exists guard skips DDL entirely on warm databases.

`scripts/seed-graph.ts` seeds 22 concepts and 21 typed edges with deterministic vectors (mulberry32 PRNG seeded by an FNV-1a hash of the label), blended 0.6 own + 0.4 neighbor-mean and L2-normalized, so graph-connected concepts are embeddably close. It upserts via `ON CONFLICT (normalized)`, exercising the legacy null-user unique index path.

## 5. Document ingestion

### 5.1 Job queue and claim

Uploads are accepted by the documents route, which stores bytes in `uploaded_files.content_base64` and inserts a `processing_jobs` row with `status='queued'` and an `s3_key` locator of the form `dbupload:<file_id>`. The live path does not use S3 for upload storage.

The worker claims jobs atomically:

```sql
UPDATE processing_jobs
SET status = 'processing', stage = 'picked', started_at = now()
WHERE job_id = (
  SELECT job_id FROM processing_jobs
  WHERE status = 'queued'
  ORDER BY started_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING job_id, user_id
```

`FOR UPDATE SKIP LOCKED` makes concurrent workers safe without a broker: a locked row is skipped, not waited on. `started_at` defaults to `now()` at insert and is overwritten at claim, so ordering is effectively enqueue order. `--single-run` loops `pickAndProcessOne()` until it returns false, then exits; `--loop` polls every 3 s (configurable) and issues an initial `SELECT 1` to wake a scaled-to-zero CockroachDB Serverless cluster.

### 5.2 Worker pipeline stages

`processJob` advances the job through a stage/progress state machine:

```
queued → picked → parsing (10%) → extracting (40%) → complete (100%)
                                   ↘ failed (100%)
        ↘ duplicate → complete (100%, zeroed result)
```

1. **Parsing.** Load the job row, resolve the `dbupload:` locator, fetch `content_base64` user-scoped, decode to a Buffer, call `parseDocument(format, buffer, filename)`. Trimmed text under 10 chars raises "No extractable text found" (scanned-document guard).
2. **Dedup.** sha256 of the text; if `documents` already has `(user_id, content_hash)`, the job completes as `duplicate` with a zeroed result and the uploaded file is deleted. No AI calls occur.
3. **Document row.** INSERT into `documents` with `s3_key NULL` (content lives in the row).
4. **Extraction.** `getDependencies().ingestionPipeline.ingestDocument(content, filename, file_type, documentId, userId)`. The pipeline orchestrates classification, sectioning, extraction, embedding, bucket writes, relationship mapping, and correlation; its internals are module-level contracts (`pipeline.ts`, `smart-processor.ts`, `correlation-engine.ts`) returning `DocumentIngestionResultPayload`.
5. **Result write.** `documents.domain`/`file_type` updated from the result; the job row receives the full result JSONB.
6. **Cleanup.** `cleanupUploadedFile` deletes the `uploaded_files` row when the locator is `dbupload:`.

### 5.3 Extraction quality gates

`ingestion/extractor.ts` is the validation boundary between LLM output and durable memory. `parseJsonArraySafe` attempts, in order: direct `JSON.parse`, fenced ```json block extraction, whole-array regex, then per-object regex collection. `parseAndValidateRawConcepts` then applies:

- **Cleaning**: labels stripped of bullets/numbering/trailing sentence punctuation, capped 120 chars; definitions capped 2000; significance capped 1000; smart quotes removed; whitespace collapsed.
- **Fragment rejection** (`isFragmentLabel`): length <3 or >80; >6 words; sentence punctuation (`!?;`, comma-lists, period-space); trailing connectors (`for, of, the, to, with, by, that, which…`); leading pronoun with ≥3 words; finite verb with ≥3 words; single generic stopword.
- **Restatement rejection** (`definitionRestatesLabel`): content words (>3 chars, non-stopword) counted; <3 new words beyond the label → reject; label/definition overlap ≥0.5 with <4 new words → reject; "process of X" boilerplate whose stem matches the label → reject; definition equal to or barely longer than the label → reject.
- **Typing/importance**: fuzzy type normalization into the seven concept types; importance clamped 1–10 (default 5), filtered below `MIN_CONCEPT_IMPORTANCE` (4).
- **Dedup and cap**: sort by importance desc, dedupe by normalized label keeping higher importance (tie: longer definition), slice to 80.
- **Related whitelist**: `related` entries are kept only if they match an accepted label or an existing user memory label, ≤4, no self-reference, deduped.

A second `isLowQualityConcept` pass runs after `createConceptFromRaw`. The deprecated `extractFromChunks` stub returns empty and logs a warning; the live path uses the smart-processor.

### 5.4 Prompt construction

`prompts/extraction-prompt.ts` builds a system prompt from: domain guidance (12 domains), field-type guidance (10 types), and strict rule blocks — label quality, grounding (no outside knowledge), structural-forbidden (no Overview/Summary/Introduction concepts), contribution naming, results/metrics extraction, related whitelist, significance. Target concept count = `clamp(round(words/350), 3, 12)`, capped by `maxConcepts`. Up to 40 existing memories are injected as `- label [type]: definition[:140]` lines so the model can reference them in `related`. Document text is capped at `max(2000, sectionCharCap×1.2)` = 9600 chars per call. Output is constrained to a bare JSON array. Conversation prompts target 3–10 concepts; single-message prompts target 0–5 and permit `[]`.

Sectioning parameters (config): single-call threshold 6000 chars, section cap 8000, min section 500, max 20 sections, concurrency 2. Documents under the threshold go through one call; larger documents are split and processed with bounded concurrency, then deduped across sections.

### 5.5 Embedding generation

`ingestion/embedding-generator.ts` wraps an `EmbeddingClient`. Concept input text is `label: definition` plus ` SIGNIFICANCE: …` when present. Preprocessing collapses whitespace and truncates at 8000 chars, preferring a sentence/space boundary if it falls past 50% of the cap. An in-process LRU-ish cache (Map, max 500 entries, 30-min TTL, evict oldest insertion) short-circuits repeat texts. `generateBatch` resolves cache hits first, then processes uncached texts in chunks of `concurrency` (4 default, 8 in the worker) via `Promise.allSettled`; failures yield `null` rather than aborting the batch. Validation requires exact dimension (dynamic `getEmbeddingDimension()` override or config 1024), all-finite values, and at least one non-zero. Retry: 2 attempts beyond the first, base 5000 ms ×2^attempt; cooldown and rate-limit errors are force-retried even when flagged non-retryable.

### 5.6 Buckets, merging, relationships

Bucket creation/merge is keyed on the normalized label per user (the partial unique indexes). A merge appends a `bucket_items` row, refreshes strength/access, and raises importance to the max; a new bucket starts at strength 0.5 with the importance-derived decay rate. Embeddings upsert on `bucket_id`.

`relationship-mapper.ts` produces edges from two sources:

- **Extraction edges** (`mapFromExtraction`): for each raw concept's `related` entries whose normalized labels match accepted concepts, a `related_to` edge at confidence 0.7, `source_text = definition[:500]`. Deduped; store errors (duplicate/constraint) are swallowed.
- **Cross-document edges** (`discoverCrossDocument`): per concept with an embedding, `searchSimilar(vector, 5)`; matches strictly inside the (0.6, 0.99) similarity window and with a different normalized label become `related_to` edges at confidence `similarity × 0.7`. The upper bound excludes near-duplicates (those merge instead); the lower bound excludes weak noise.

### 5.7 Correlation

The correlation stage (config-gated, enabled by default) computes cross-document structure: min similarity 0.7, strong 0.8, max 5 links/concept, max 150 edges/document, top-10 related documents, connectivity weight 0.12. It emits `ConnectionStats` (exactMerges, semanticConnections, crossDocumentConnections, strongConnections, connectionScore) and writes `document_links`. Optional AI relationship typing is disabled by default (max 20 calls when enabled). The standalone correlation engine and the pipeline's internal correlation logic are slated for consolidation (roadmap).

### 5.8 Result normalization and failure handling

The worker treats pipeline output as an untrusted boundary: `normConn`, `normRelated`, `normTop`, `normExtraction` clamp units to [0,1], coerce non-negative ints, and validate UUIDs with a strict regex before anything reaches the job's `result` JSONB. `status === "failed" | "empty"` maps to a failed job with the first error; otherwise complete. Any thrown error in `processJob` is caught in `pickAndProcessOne`, which marks the job failed with the message. Failed jobs are terminal — there is no retry queue or DLQ on the live path.

## 6. Memory strength lifecycle

### 6.1 Decay

`memory/decay.ts` defines the pure model:

```
rate(importance) = 0.10  (importance ≥ 8)
                 = 0.15  (importance ≥ 5)
                 = 0.20  (otherwise)

strength(t) = clamp(initial · (1 − rate)^days_since_access, 0, 1)   [round 4dp]
```

`days ≤ 0` returns the initial value unchanged. `getDecayCurve` samples day 0..N for the UI.

### 6.2 Reinforcement

```
refresh(s) = min(1, s·0.7 + 1.0·0.3)   [round 4dp]
```

`StrengthTracker.onAccess` writes the refreshed strength, `last_accessed = now()`, and `access_count + 1` in one UPDATE. `onMultiAccess` reads strengths for a batch (`ANY($1)`), defaults missing buckets to 0.5, and updates sequentially. Reinforcement is applied when memories are injected into context, creating the use-it-or-lose-it feedback loop.

### 6.3 Categories and scan

`categorize`: ≥0.7 strong; ≥0.4 fading; ≥0.1 critical; else forgotten. Note the critical floor is `forgottenThreshold` (0.1); the configured `CRITICAL_THRESHOLD` (0.4) is not used by `categorize` — the critical band is [0.1, 0.4).

`DecayEngine.runDecayScan` performs a **full-table scan** (`SELECT * FROM buckets`, all users), computes current strength per row, skips rows where |Δ| < 0.001, UPDATEs changed strengths row-by-row, and records category crossings (direction up/down). This is O(N) with per-row writes; acceptable at current scale, a known scaling limit (§12). Stored strength is thus a periodically-materialized value; `getCurrentStrength` computes the true value lazily between scans, so stored and computed strength can diverge by design until the next scan reconciles them.

### 6.4 Reminders and contradictions

`ReminderEngine.scanForCriticalMemories` selects buckets with importance ≥7 (user-scoped when a valid UUID is supplied), computes current strength, and collects those in critical or forgotten state, sorted importance desc then strength asc. `checkAndGenerate` rate-limits: if an active reminder exists younger than 24 h, it returns that reminder instead of generating a new one. Generation snapshots the top 5 memories into a JSONB `memories` column and a templated message. Actions are constrained to `keep_active | archive | boost`, each setting `action_taken` and dismissing.

Contradiction detection is a substring heuristic: for identical normalized labels, eleven negation pairs (`is/is not`, `can/cannot`, `always/never`, `increases/decreases`, `enables/disables`, `true/false`, …) are checked for polarity flips between existing and new definitions. This is lexical, not semantic; it flags obvious contradictions and misses paraphrased ones.

## 7. Retrieval and context assembly

### 7.1 Query analysis contract

The query analyzer produces a `QuerySpec`: `keyTerms`, `expandedTerms`, `intent`, `domain`, `specificity` (0–1), `preferredTypes`, `isAbstractQuery`, `documentScoped`, `currentDocumentId`, `recentBucketIds`, `isChitchat`. The intent taxonomy is `recall, compare, build_on, verify, explore, summarize, debug, explain, chitchat`. Analysis can run as a single AI call or a zero-API heuristic path. The retriever consumes this spec and returns candidates carrying per-method scores (`vectorScore`, `textScore`, `graphScore`) plus a `connectivity` object (score, degree, crossDocumentDegree, avgConfidence, connectedToCurrentDocument, connectedToRecent). Vector matching uses cosine distance against the indexed `embeddings` table (`1 − (vector <=> query)`); lexical matching uses SQL `ILIKE` over labels/definitions; graph expansion follows `relationships` edges from the vector/text hits. Each method covers a failure mode of the others: embeddings miss exact terms, ILIKE misses paraphrase, graph misses unconnected concepts.

### 7.2 Candidate scoring

`injection/scorer.ts` computes:

```
semantic   = clamp(0.5·vector + 0.3·text + 0.2·graph)  ×1.15 if preferredTypes matches
recency    = exp(−0.1 · hours_since_access)            (0.3 if never accessed)
connectivity = clamp(base + 0.1·currentDoc + 0.05·recent)

raw = 0.45·semantic + 0.30·strength + 0.25·recency + 0.12·connectivity
      + importanceBoost + significanceBoost + overviewBoost
      + documentAffinityBoost + targetBoost − genericPenalty
```

The three primary weights sum to 1.0; connectivity (0.12) is an additive bonus beyond the unit-weighted core. Boosts:

| Signal | Condition | Value |
|---|---|---|
| Importance | abstract/main query, importance ≥9 / ≥8 / ≥7 | 0.35 / 0.25 / 0.15 |
| Importance | results query + fact, importance ≥8 | 0.20 |
| Importance | problem query + problem, importance ≥8 | 0.20 |
| Importance | default, importance ≥9 | 0.10 |
| Significance | length >100 / >50 / else | 0.05 / 0.03 / 0.01 |
| Overview | abstract/main + overview-ish label, importance ≥8 / else | 0.30 / 0.15 |
| Document affinity | documentScoped + same document | 0.10 |
| Target match | weighted term hits ≥6 / ≥4 / ≥2 (label×2, definition×1) | 0.15 / 0.10 / 0.05 |
| Generic penalty | label in generic set | −0.05 |
| Weak-fact penalty | fact, importance ≤3, definition <30 chars | −0.03 |

Query classification uses regexes for results/main/problem patterns; `isBroadQuery` is specificity < 0.3.

### 7.3 Normalization

Raw scores are sorted descending. If the range < 0.001, scores become uniform `1/n`. Otherwise a range-scaled softmax: `exp((raw − max) / max(range, 0.1))`, normalized by the sum. This is a temperature-scaled softmax over the observed range, not a standard softmax over raw values; it keeps the distribution sharp when scores are close and flat when they are identical. Rank is assigned by sorted position. The configured `tieBreakThreshold` (0.05) is not consumed by this scorer. A `ScoringDebug` object records counts, flags, top boost values, and per-phase timings.

### 7.4 Injection suppression

`injection/assembler.ts` gates whether any context is injected at all:

```
hasDirectEvidence = topSemantic ≥ 0.12  OR  topText ≥ 0.5
broadRecall       = intent ∈ {recall, summarize, explore} AND specificity < 0.4
suppress          = isChitchat OR (NOT broadRecall AND NOT isAbstractQuery AND NOT hasDirectEvidence)
```

Chitchat never injects. Abstract and broad-recall queries bypass the evidence floor (they legitimately need overview memories with low lexical overlap). Everything else requires a semantic floor of 0.12 or a strong lexical rescue of 0.5. Suppression returns an empty context block — the model answers without memory rather than with noise.

### 7.5 Forgetting budget and diversity

`memory/forgetting-budget.ts`: base budget 20; specificity > 0.8 → `ceil(20·0.6)` = 12; > 0.5 → `ceil(20·0.8)` = 16; else 20; clamped to candidate count. `enforceBudget` sorts by relevance, drops candidates below 0.015, and caps any single source at `ceil(budget·0.6)` (enforced once more than 2 items are selected). `ensureTypeDiversity` swaps the last dominated-type item for a different-type candidate when one type exceeds 70% of the selection and fewer than 2 types are present. The assembler then applies a second source-diversity pass (`floor(budget·0.6)` per source with deferred backfill) and sorts by rank.

### 7.6 Context block

Selected memories are formatted into a bounded block:

```
=== RETRIEVED MEMORIES FROM THE USER'S KNOWLEDGE BASE ===

(1) [FACT] Label: definition [strength: 85%] [source: file] [connection: 0.72] [linked to current document]
...
=== END OF CANDIDATE MEMORIES ===
```

A `SYSTEM_HEADER` instructs the model to weave memories naturally, synthesize related ones, and respond normally when none are relevant. The response carries `selectedMemories` (injected) and `availableMemories` (all scored candidates) plus timings, giving the frontend a full memory trace of what influenced the answer and what was considered but not injected.

## 8. AI provider layer

`agent/ai-provider.ts` defines the `AIProvider` interface (`chat`, `structured`, `embed`, `healthCheck`, `supportsTask`) over four task types (`chat | extraction | structured | embedding`), an `AIError` with a `retryable` flag, `parseModelUri`, `validateEmbeddingVector`, and `isRetryableAiError` (message-pattern classification for timeout/throttle/429/5xx/network). `parseJsonAny`/`parseJsonArray` provide the same fenced/array/object fallback chain used by the extractor.

`provider-registry.ts` instantiates `GoogleProvider` for google and `OpenAICompatibleProvider` for groq/sambanova/mistral/nvidia, merges them over any existing providers (Bedrock/Ollama), and computes order: default → requested fallbacks → cloud order → remaining. `provider-health.ts` runs health checks in parallel via `Promise.allSettled` with a 15 s per-provider timeout, aggregating into `healthy | degraded | unhealthy`. The model router (config: cooldown 45 000 ms, strict mode flag) applies per-task model URIs and falls back across the ordered providers, placing failing providers on cooldown. Embedding generation wraps this with its own retry/cache layer (§5.5).

## 9. Background scheduling

Three independent schedules drive background state:

1. **Document worker** — GitHub Actions every 5 min, single-run drain (§5).
2. **Decay/reminder crons** — Vercel endpoints invoking `scanner.runDecayScan()` / `runReminderScan()`. `Scanner` orchestrates decay → strength summary → reminders → orphaned-relationship cleanup. `runReminderScan` without a userId returns counts only; reminder *generation* requires a user context, so the cron path surfaces critical counts while per-user generation happens through the reminders API.
3. **Sandbox sweep** — deletes users where `is_sandbox AND expires_at ≤ now()`, cascading all their data.

`Scanner.getScanStatus` returns fresh `Date()` placeholders rather than persisted timestamps — last-scan times are not durably tracked.

## 10. State management and concurrency

**Durable state** lives exclusively in CockroachDB: memory buckets/items/embeddings/relationships, documents and raw chunks, the job queue, reminders/contradictions, sessions/messages, users/sandbox metadata, document links. **Ephemeral state** is instance-local: the pg pool, dependency singletons, the embedding cache, provider cooldowns. Nothing ephemeral is shared across Vercel instances or between API and worker; the database is the only synchronization substrate.

Concurrency control points:

- Job claim uses `FOR UPDATE SKIP LOCKED` — safe multi-worker, no broker.
- Writes use serializable transactions with whole-unit retry on `40001`.
- Bucket dedup is enforced by partial unique indexes, not application locks; merge races resolve via upsert/conflict handling.
- Strength has a dual representation: a stored, scan-materialized value and a lazily computed current value. Reads that need freshness compute; the scan reconciles and detects threshold crossings. This avoids per-read writes at the cost of temporary divergence.
- Reminder rate-limiting is stateful in the `reminders` table (24 h window), not in memory.

The strength stored-vs-computed duality and the full-table decay scan are the primary state-management trade-offs: correctness is preserved by lazy computation, while materialization and crossing detection are batched.

## 11. Security boundaries

Authentication is JWT (24 h / 7 d) with bcrypt-12 password hashing; a dev bypass (`DEV_BYPASS_AUTH` + token + email) exists and defaults off. All memory/document/session/reminder/job queries are user-scoped. The shared sandbox user (`shared-demo@contextos.local`, TTL 60 min, upload cap) provides ephemeral public-demo isolation, reclaimed by the sweep's cascade delete. Transport: helmet headers, single-origin CORS with credentials, 10 MB body caps; production error responses hide internals.

Known gaps: the decay and reminder cron endpoints have no authentication; only sandbox-sweep checks an optional `CRON_SECRET`. There is no rate limiting on the Express app. The JWT secret has a dev default that must be overridden in production. `uploaded_files` is not defined in `init-db.sql`. These are documented limitations, not hidden behavior.

## 12. Design trade-offs and known limitations

**Concept extraction over chunk RAG.** Extraction cost is paid once per document; retrieval operates on structured, dedupable units with importance and relationships rather than arbitrary windows. The cost is extraction fallibility, mitigated by the quality gates and a raw-text fallback. Fragment/restatement rejection trades recall for graph cleanliness.

**Single CockroachDB.** Relational + vector + graph in one store gives transactional consistency across memory, embedding, and edges, and eliminates polyglot operational overhead. The cost: lexical search is `ILIKE` (scan-bound, no inverted index), graph traversal is recursive SQL rather than a native graph engine, and the vector index is the only specialized index. At large scale the text-search and full-table decay paths are the first bottlenecks.

**DB-backed queue + Actions cron over SQS/Lambda.** Zero broker infrastructure, durable, concurrency-safe via `SKIP LOCKED`. Costs: 5-minute scheduling granularity, a 15-minute execution ceiling, single-runner drain, terminal failed jobs (no DLQ/retry), and base64 file bytes in the database pressuring storage.

**Serverless Express.** One function for the whole app simplifies routing and middleware at the cost of cold starts (mitigated by skipping schema init and the lazy readiness singleton) and instance-local caches/pools that cannot be shared. Pool clamping (10–20) bounds per-instance connection pressure on CockroachDB.

**Additive connectivity and range-scaled softmax.** Connectivity is a bonus beyond unit weights, so highly-connected memories can outrank purely semantic matches — intentional for a graph memory. The range-scaled softmax adapts sharpness to score spread but makes absolute relevance values batch-relative, not comparable across queries.

**Dual provider-definition systems.** `config.ts` and `provider-config.ts` both build provider definitions with different defaults and orderings. This is redundant and a drift risk; consolidation is outstanding.

**Relationships dual representation.** Canonical-string keys plus optional UUID FKs reflect a migration from label-keyed to id-keyed edges; the unique constraint still lives on the string triple.

**Latent defects.** `models/bucket.model.ts#buildBucketUpdateSet` emits `$$$<n>` for the canonical placeholder (malformed parameter syntax) while other fields use `$<n>`; any update path setting `canonical` through this builder will fail. `CRITICAL_THRESHOLD` and `tieBreakThreshold` are configured but unused by `categorize`/scorer respectively. `getScanStatus` returns placeholder timestamps. The embedding cache's `hitRate` is a stub (always 0). The SAM stack's 1536 default and missing `functions/auth` make it non-deployable as-is.

**Scaling limits.** Full-table decay scan with per-row UPDATEs; `ILIKE` lexical search; `SELECT *` bulk status scans; instance-local embedding cache; base64 uploads in DB. These are acceptable at the current 10K–1M bucket design envelope but define the re-architecture boundary: batched strength writes, an inverted/trigram index for lexical search, paginated scans, a shared cache, and object-storage uploads.