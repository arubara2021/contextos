# ContextOS Status and Limitations

## 1. Audit scope

This audit covers every backend source file, both deployment configurations, the schema, the workflow, and the frontend client layer, auth layer, and type contracts. Not reviewed: `frontend/src/pages/*`, `frontend/src/components/*`, `frontend/src/cortex/*`, `frontend/src/hooks/*` other than `useAuth`, `backend/src/utils/text-cleaner.ts`, the maintenance scripts `backfill-domain.ts`, `clean-db.ts`, `ingest-pdf.ts`, `wipe-data.ts`, and all test bodies. Claims below about those surfaces are limited to their existence and wiring, never their internals.

## 2. Fully implemented and live

These paths are wired end to end and reachable from a deployed entry point.

- **Authentication and accounts.** Register, login, profile read and update, password change, JWT issuance and verification, bcrypt hashing, per-route rate limits on register, login, and demo start (`api/users.routes.ts`, `auth/middleware.ts`, `auth/tokens.ts`, `auth/password.ts`).
- **Session management.** Create, list with lateral-join preview, read, rename, delete, all ownership-checked (`api/sessions.routes.ts`, `storage/session-store.ts`).
- **Document ingestion.** Upload to `uploaded_files`, job enqueue, GitHub Actions dispatch, worker claim with `FOR UPDATE SKIP LOCKED`, parse, sha256 dedupe, domain and field-type classification, sectioned extraction, embedding, bucket upsert, relationship sync, correlation (`api/documents.routes.ts`, `worker.ts`, `ingestion/pipeline.ts`, `ingestion/smart-processor.ts`, `ingestion/correlation-engine.ts`).
- **Chat retrieval and response.** Validation, small-talk fast path, AI-assisted query analysis with heuristic fallback, document-focus resolution, three-search retrieval, scoring, suppression gate, budget enforcement, prompt construction, model call with one retry and a canned fallback, memory trace enrichment, post-response reinforcement (`api/chat.routes.ts`, `injection/*`, `agent/prompt-builder.ts`).
- **Memory management.** List with filters, stats, detail with connectivity and decay curve, patch of canonical, importance, and type, delete with embedding and relationship cleanup (`api/memories.routes.ts`).
- **Reminders and contradictions.** Check-and-generate, list, dismiss, action, contradiction list and resolve (`api/reminders.routes.ts`, `memory/reminder-engine.ts`).
- **Export.** Memories, conversations, S3 backup with 24-hour presigned URL, stats (`api/export.routes.ts`).
- **Health.** Root, live, ready, providers, with cached AI and storage probes (`api/health.routes.ts`).
- **Memory mathematics.** Decay, reinforcement, categorization, budget, scoring, and assembly are complete and internally consistent (`memory/decay.ts`, `memory/forgetting-budget.ts`, `injection/scorer.ts`, `injection/assembler.ts`).
- **Provider routing.** Multi-provider chat, extraction, structured, and embedding routing with cooldown, retry-after parsing, and per-task model resolution. `ModelRouter` does expose `sendMessage` and `generateStructured`, so the analyzer overlay and the extraction task path both execute (`agent/model-router.ts`).
- **Schema.** Fourteen tables, partial unique dedup indexes, covering indexes, and the CockroachDB vector index (`scripts/init-db.sql`, `api/documents.routes.ts` for `uploaded_files`).

## 3. Partially implemented

- **PDF parsing.** `parsePdf` delegates immediately to `tryFallbackPdfParse`. The pdfjs layout pipeline (`processPage`, `detectColumns`, `buildMultiColumnLines`, heading-marker injection, font-size thresholds) is defined and unreachable. `pdfjs-dist` is a declared dependency that the live path never loads, and the failure message names it anyway.
- **Markdown.** `stripFormatting` removes heading markers before the text reaches classification and sectioning, so markdown documents classify as `notes` and lose heading-based sectioning.
- **CSV and JSON.** The returned `text` is a reconstruction: six preview lines for CSV, depth-limited key summaries for JSON. Row data beyond the fifth data row never reaches extraction or storage.
- **DOCX.** The repeated-line filter deletes every occurrence of any 3-to-80-character line appearing at least `max(3, 15%)` times, including legitimate repeated body lines.
- **Graph traversal.** Retrieval performs one hop via `expandFromBucketIds`. `getMultiHop(startIds, 2)` exists and is never called.
- **Strength state.** Three rate-resolution paths disagree at importance 4 and after merges; the stored `decay_rate` is never recomputed on merge; the retriever ignores it entirely.
- **Reinforcement.** Merge refresh uses unrounded SQL; `refreshStrength` rounds to four decimals and absorbs at 0.9999; the reminder boost passes `Date.now()` as current strength and saturates to exactly 1.0.
- **Reminders.** `keep_active` and `archive` record a label and dismiss; neither touches memory state. Dismissing all active reminders clears the 24-hour rate-limit reference. The message text reports at most five memories while `criticalCount` reports the true total.
- **Contradictions.** Detection compares canonical labels with plain lowercase equality, not `normalizeKey`, and uses substring negation pairs in which the negative contains the positive, so two agreeing negated definitions flag as conflicting. No deduplication exists, and no producer runs in the reviewed surface.
- **Settings update.** `PATCH /settings` validates seven fields, logs them, and returns success with a note. Nothing is written to config, database, or process state.
- **Cron lifecycle.** The decay and reminder cron handlers call `initializeDependencies()` without `initPool()`; the first query throws, the scanner swallows it, and both return `200 {"ok":true}` having done nothing. Only `sandbox-sweep` initializes the pool.
- **SAM stack.** `AuthFunction` points at a missing `functions/auth` directory; `EmbeddingDimension` defaults to 1536 against a `VECTOR(1024)` column; neither SQS queue is wired to any function; the authorizer regex uses an `A-z` range; CORS is `'*'`.
- **deploy.sh.** Handler compilation, change-set wait, and stack wait are each guarded with `|| true`, and success is printed unconditionally.

## 4. Dead code, stubs, and unimplemented abstractions

- `processDocumentAsync` is the only path that encrypts and uploads a file copy to S3. No route calls it.
- `ingestDocumentFast` and `ingestDocumentAsync` have no callers.
- `RawStore.storeDocumentInS3` is unreachable because `S3_CONTENT_THRESHOLD` is `Infinity`. `RawStore.getChunksByDocumentId` filters on `message_id` with a document id and cannot return document chunks; the route uses its own correct query instead.
- `tasks/decay-scan.ts`, `tasks/reminder-dispatch.ts`, `tasks/sandbox-sweep.ts` export interval schedulers that no entry point starts.
- The `graphSearcher` object built in `dependencies.ts` is injected into `Retriever` and never referenced; expansion uses `RelationshipStore` or a legacy SQL fallback.
- The injected `ConceptExtractor` instance is unused; the pipeline calls the standalone `isLowQualityConcept`. `parseAndValidateRawConcepts` is not on the live document path, so its stricter cleaning, sorting, and second quality pass never run.
- `optionalAuthMiddleware`, `requireRole`, `rateLimitByUser`, `refreshToken`, `decodeTokenUnsafe`, `getTokenExpiration`, `isTokenExpired`, `getTokenRemainingSeconds` are exported and unmounted or uncalled server-side.
- `validatePasswordStrength` and `validateSessionCreate` are unused by routes.
- `ModelRouter.sendStream` invokes `onChunk` once with the full text; `BedrockClient.sendMessageStream` is never called. The `_modelKey` parameters of `send` and `sendStream` are ignored. `extractConcepts`, `classifyRelationship`, `analyzeQuery`, `summarize`, and `health` have no callers; `AI_RELATIONSHIP_TYPING_ENABLED` is parsed and never consumed.
- `EmbeddingGenerator.generateForConcept` and `generateForQuery` are unused; the pipeline builds its own embedding text including `RELATED`. `getCacheStats().hitRate` always returns 0.
- `RelationshipMapper.mapRelationships` is a deprecated stub. `discoverCrossDocument` runs only when no tenant resolved, which the worker never allows.
- `StrengthTracker.applyStrengthUpdate` has no caller. `Scanner.getScanStatus` runs a full-table scan and returns three `new Date()` placeholders. `Scanner.runFullScan` hardcodes `decay.bucketsScanned: 0`.
- Type-level surface with no implementation: `IngestionPipelineConfig`, `buildDefaultIngestionPipelineConfig`, `PreparedChunk`, `MetadataGateResult`, `FastIngestionResult`, `IngestionEventRow`, `IngestionStatsRow`, `ExtractionFeedbackRow`, `IngestionErrorRow`, `ChunkMetadataRow`, `ReprocessorResultPayload`, `INGESTION_STAGES`. No tables, writers, or readers exist for any of them.
- The `conversations` table described in the README does not exist in the schema.
- Cold storage, S3 tiering, memory reactivation, and strength reset on retrieval are not implemented anywhere. Forgotten is a read filter only.
- `ProcessingStage` differs across `types/ingestion.types.ts`, `worker.ts`, and `frontend/src/types.ts`; `picked`, `extracting`, and `correlating` are variously written, undeclared, or undeclared-and-unwritten.

## 5. Architectural bottlenecks

- Full-table scans on every decay run (`SELECT * FROM buckets`), every `bulkStatus` call (seven callers including `GET /settings`, `GET /memories/stats`, and `getScanStatus`), the reminder scan, and `countByCategory` (four parallel counts).
- Lexical search is leading-wildcard `ILIKE` on three columns with no trigram, GIN, or full-text index.
- Decay scan and `onMultiAccess` issue one `UPDATE` per row sequentially; a full budget injection costs one select plus twenty updates on the request path.
- The vector index carries no tenant predicate; scoped searches join and filter around the ANN ordering, and threshold searches apply the cutoff after `LIMIT`.
- All caches, cooldowns, rate limits, and the conversation ingestion queue are instance-local and non-durable.
- `uploaded_files` stores base64 blobs up to roughly 67 MB per row with no foreign key, index, or expiry.
- The backend is one Vercel function at `maxDuration: 60`; the worker has a 15-minute ceiling, no reaper, terminal failures, and no dead-letter path.
- `strengthenCoAccess` is O(n squared) in statements per call, though currently uncalled.
- Correlation reads filter `relationships.metadata` JSONB with no expression or GIN index.

## 6. Edge-case failure modes

- `normalizeKey` deletes non-ASCII characters, so non-Latin labels collapse to the empty string; a second such label for the same tenant violates the partial unique index.
- Hyphenated and spaced forms of a phrase produce different keys and never merge.
- Seeded buckets carry space-joined normalized keys while live writes use underscore-joined keys, so seeded and ingested copies of one concept coexist; canonical-equality fallback in edge resolution masks this for traversal only.
- `mergedBucketIds` is computed as a tail slice of an order-preserving id list, so correlation exact-merge analysis inspects arbitrary buckets.
- The bulk merge `UPDATE` matches `bucket_id` alone, with no tenant predicate.
- `uq_relationship` remains on the canonical string triple, so identical label pairs across tenants collide and the conflict clause keeps the first tenant.
- Passwords of 73 to 128 characters pass validation and throw inside `hashPassword`, surfacing as 500.
- `PATCH /users/me` with the caller's own current email returns 409.
- Session routes cast unvalidated path parameters, so malformed ids produce 500 rather than 404.
- `GET /memories` passes `Number(req.query.limit)` and `offset` without NaN checks into SQL.
- `sessionStore.exists` has no user predicate, allowing cross-tenant transcript reads and writes in chat.
- Reminder dismiss, reminder action, contradiction resolve, `onAccess`, `onMultiAccess`, `deleteEmbedding`, and `deleteByBucket` write by primary key without a tenant predicate.
- A worker throw before cleanup leaves the base64 upload row orphaned indefinitely.
- `scripts/init-db.ts` re-runs fail on `ADD CONSTRAINT` statements; `database.ts` skips them via the users-exists guard. `verifySchema` omits four tables.
- `AI_ALL_COOLDOWN` and `AI_EMBEDDING_ALL_COOLDOWN` never equal the `ALL_PROVIDERS_COOLDOWN` constant the embedding generator checks; the force-retry fires only through message substrings.
- `soonestCooldownMs` scans all providers regardless of task support.
- Groq silently caps 4096-token extraction requests to 3072.
- The OpenAI-compatible adapter marks any message containing "token" non-retryable, which can suppress retry on rate-limit text.
- Committed source strings contain mojibake in `package.json`, `frontend/src/constants.ts`, `models/user.model.ts`, `scripts/seed-graph.ts`, `scripts/run-decay-scan.ts`, `agent/prompt-builder.ts`, and `api/documents.routes.ts`, indicating encoding corruption in the repository itself.

## 7. Testing gaps

- No workflow runs tests. `.github/workflows/worker.yml` is the only workflow.
- `testMatch` covers `*.test.ts` and `*.spec.ts`, so `ai-providers.acceptance.ts`, `correlation.acceptance.ts`, `phase1.acceptance.ts`, and the eight scratch scripts under `tests/` never execute.
- `tests/utils/chunk-splitter.test.ts` and `tests/utils/json-parser.test.ts` reference modules absent from `src/utils`, which contains only `logger.ts` and `text-cleaner.ts`.
- Untested modules include `query-analyzer.ts`, `smart-processor.ts`, `correlation-engine.ts`, all four parsers, `model-router.ts`, `google-provider.ts`, `openai-compatible-provider.ts`, `tasks/*`, the cron handlers, and the sessions, users, settings, export, health, demo, documents, and reminders routes.
- Coverage excludes `src/models/**`, hiding the malformed `$$$n` placeholder in `bucket.model.ts#buildBucketUpdateSet`.
- `isolatedModules: true` in the ts-jest transform skips type checking; the backend tsconfig excludes tests; the frontend has no test runner at all.
- `lint` and `format` scripts reference binaries absent from `devDependencies`.
- `--forceExit --detectOpenHandles` in the test script indicates known lingering handles.

## 8. README and configuration drift

| README or config claim | Code reality |
|---|---|
| Two-hop graph traversal | One hop; `getMultiHop` uncalled |
| `conversations` table | Absent from schema |
| Cold storage, S3 tiering, reactivation | Not implemented |
| Background decay scan every 4 hours | No live schedule in repo; cron endpoint is a silent no-op; task scheduler never started |
| Scorer weights 0.4 / 0.3 / 0.3 | 0.45 / 0.30 / 0.25 plus 0.12 connectivity |
| Up to five lexical queries, one per term | One OR-grouped query, or per-term parallel fallback |
| Softmax tie-breaking by strength, recency, importance | `tieBreakThreshold` unused; rank is sorted position |
| Sections see previous section outputs | Each section receives only database-derived existing memories |
| Conversation extraction deferred to session end | Per-message async extraction on every turn |
| `npm run init-db` at root | Root script is `db:init` |
| AWS Lambda, SQS, API Gateway, CloudWatch as live infra | Vercel functions plus GitHub Actions worker; SAM stack not deployed |
| MCP server read-only | Config `allowedOperations` includes INSERT, UPDATE, DELETE |
| Bedrock Nova Pro as extraction model | Config default is Claude 3.5 Sonnet; worker pins SambaNova |
| Retrieval p50 around 200 ms and the cost table | Unverified; no measurement code or recorded benchmark exists |

## 9. Unverified

The following cannot be established from source and are recorded as open: the environment values of the live deployment, any cron schedule configured outside the repository, provider account quotas and real-world cooldown frequency, whether the declared coverage thresholds pass, the rendering technology inside `frontend/src/cortex/*`, the internals of `utils/text-cleaner.ts`, and the behavior of the four unscripted maintenance scripts.