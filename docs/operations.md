# ContextOS Operations and Deployment

## 1. Vercel deployment topology

Two independent Vercel projects deploy from one repository. The root `vercel.json` contains only `{}`. It declares no build, no functions, and no cron schedules. Its emptiness is deliberate: each project sets its own root directory in the Vercel dashboard, so no shared root configuration applies.

### 1.1 Frontend project

`frontend/vercel.json` declares `framework: "vite"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`, and a catch-all rewrite `/(.*) -> /index.html`. The build script is `tsc && vite build`, so TypeScript compilation gates the bundle. `frontend/tsconfig.json` enables `strict`, `noUnusedLocals`, and `noUnusedParameters`, and sets `noEmit: true`. Any unused local or parameter fails the deployment before Vite runs. There is no frontend test step in the build.

`vite.config.ts` sets `chunkSizeWarningLimit: 1200` and aliases `@` to `./src`. The dev server binds port 3000 with `host: true` and proxies `/api` to `http://localhost:3001` with `changeOrigin`. That proxy exists only in development; in production the frontend calls the backend project's origin directly, and the backend's CORS configuration must list that origin in `CORS_FRONTEND_URL`.

### 1.2 Backend project

`backend/vercel.json` contains a single rewrite: `/api/(.*) -> /api`. Every API path collapses into one serverless function whose entry is `backend/api/index.ts`. The entire Express application, including all ten route groups and the terminal error handler, executes inside that one function.

The adapter exports `config = { maxDuration: 60 }` and memoizes readiness in a module-scoped promise:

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

`void ensureReady()` fires at module load, warming the pool during cold start rather than on first request. Schema initialization is skipped when `process.env.VERCEL` is set, removing the multi-second DDL pass from the cold path. Schema provisioning is therefore an out-of-band responsibility (`npm run db:init`). If the promise rejects, the handler returns 503 and the rejected promise stays cached for the lifetime of that instance. There is no retry of readiness itself.

Because Vercel evaluates `rewrites` after filesystem routing, the discrete function files under `backend/api/cron/` resolve to their own functions and are not swallowed by the `/api` rewrite. Each is a separate bundle with a separate module scope. **They do not share `api/index.ts` module state, so `ensureReady()` never runs for them.** Section 3 details the consequence.

### 1.3 Instance-local state

Nothing is shared across concurrent backend instances. The pg pool is clamped to 10 to 20 connections per instance by `clampPoolMax`. `EmbeddingGenerator` holds a 500-entry, 30-minute cache; `Retriever` holds a separate 1000-entry, 5-minute cache; provider cooldown state and the GitHub dispatch debounce are also per-instance. CockroachDB is the only coordination substrate.

### 1.4 Standalone runtime

`backend/src/index.ts` provides the long-lived mode used by `npm run dev` and `npm start`. Order is `initPool()`, `healthCheck()` (throws on unhealthy), `initializeDependencies()`, `app.listen(config.server.port)`. SIGTERM and SIGINT trigger `server.close()`, then `closePool()`, then `exit(0)`. This is the only mode that runs `initDatabase()` eagerly.

## 2. GitHub Actions background worker

### 2.1 Workflow definition

`.github/workflows/worker.yml` is the repository's only workflow. Triggers are `schedule: cron '*/5 * * * *'` and `workflow_dispatch`. The job runs on `ubuntu-latest` with `timeout-minutes: 15`, checks out with `actions/checkout@v4`, installs Node 20 via `actions/setup-node@v4` with npm caching keyed on `backend/package-lock.json`, runs `cd backend && npm ci`, then executes:

```
cd backend && npx ts-node --transpile-only src/worker.ts --single-run
```

`--transpile-only` disables type checking. Type errors never surface in the worker path; they surface only through `npm run typecheck:backend` or a standalone `tsc`.

Workflow environment supplies `NODE_ENV=production`, `COCKROACH_CONNECTION_STRING`, `JWT_SECRET`, the five provider keys (Mistral, SambaNova, Groq, Google, NVIDIA), AWS credentials and region, `BEDROCK_REGION`, `SANDBOX_SHARED_EMAIL=shared-demo@contextos.local`, `SANDBOX_SHARED_ENABLED=true`, and two overrides that differ from application defaults: `AI_EXTRACTION_MODEL=sambanova://Meta-Llama-3.3-70B-Instruct` and `EMBEDDING_CONCURRENCY=8` (application default is 4). Every other setting falls back to the Zod defaults in `config.ts`.

### 2.2 Execution semantics

`--single-run` calls `runOnce()`: `initPool()`, `initializeDependencies()`, then drains the queue by looping `pickAndProcessOne()` until it returns false, with `closePool()` in a `finally` block and `process.exit(0)`.

The claim is a single atomic statement:

```sql
UPDATE processing_jobs
SET status = 'processing', stage = 'picked', started_at = now()
WHERE job_id = (
  SELECT job_id FROM processing_jobs
  WHERE status = 'queued' ORDER BY started_at ASC LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING job_id, user_id
```

`FOR UPDATE SKIP LOCKED` makes concurrent runners safe without a broker. Stage progression is `picked`, `parsing` at 10 percent, `extracting` at 40 percent, then `complete` or `failed` at 100 percent. A content-hash collision short-circuits to `complete` with a zeroed result and `result.status = "duplicate"`. The `duplicate` member of `ProcessingJobStatus` is never written to the column.

Bytes are read from `uploaded_files.content_base64` via the `dbupload:<file_id>` locator in `processing_jobs.s3_key`. `cleanupUploadedFile()` deletes that row on every terminal state, including duplicate and failure.

Two operational consequences follow. Failed jobs are terminal: there is no retry queue and no dead-letter path on the live system. And the 15-minute job ceiling can terminate a run mid-document, leaving `status='processing'` with no reaper to reset it. Such a job is never reclaimed, because the claim predicate selects only `status='queued'`.

### 2.3 Upload-triggered dispatch

`documents.routes.ts` calls `triggerGitHubWorker().catch(() => {})` immediately after queueing, before returning 202. `tasks/github-dispatch.ts` reads three variables at module load:

| Variable | Default | Effect |
|---|---|---|
| `GITHUB_DISPATCH_TOKEN` | empty | Absent token returns false immediately, no dispatch |
| `GITHUB_REPO` | `arubara2021/contextos` | Target repository |
| `GITHUB_WORKFLOW_FILE` | `worker.yml` | Target workflow filename |

The module keeps `lastDispatch` and enforces `MIN_INTERVAL_MS = 10_000`. The timestamp is written **before** the fetch, so a failed dispatch still consumes the debounce window. The request is `POST /repos/{repo}/actions/workflows/{workflow}/dispatches` with a bearer token, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, and body `{"ref":"main"}`. The branch is hardcoded. Success is HTTP 204; any other status logs a warning and returns false.

Because both the token and the debounce are module-scoped, the token cannot be rotated at runtime, and N concurrent Vercel instances can each dispatch once per 10 seconds. Without a token, latency falls back entirely to the five-minute schedule.

## 3. Scheduled execution paths

Three cron endpoints exist as discrete Vercel functions. Three interval-based task modules also exist. They are not the same code, and only one of the three endpoints performs work.

### 3.1 Cron endpoints

| Endpoint | Pool init | Auth | Behavior |
|---|---|---|---|
| `/api/cron/decay-scan` | **absent** | none | `initializeDependencies()`, `scanner.runDecayScan()` |
| `/api/cron/reminders` | **absent** | none | `initializeDependencies()`, `scanner.runReminderScan()` |
| `/api/cron/sandbox-sweep` | `initPool()` | optional `CRON_SECRET` bearer | `DELETE FROM users WHERE is_sandbox AND expires_at <= now()` |

The decay and reminder handlers call `initializeDependencies()` but never `initPool()`. `initializeDependencies()` constructs stores and engines without touching the pool. The first query therefore reaches `getPool()` with `pool === null` and throws `Database pool not initialized`. `Scanner.runDecayScan` catches that error and returns `[]`; `Scanner.runReminderScan` catches it and returns `{criticalCount: 0, reminderGenerated: false}`. Both handlers then respond **200 `{ok: true}`**. These two endpoints report success while performing zero database work.

`sandbox-sweep` initializes the pool explicitly and functions correctly. Its guard is conditional: `if (secret && auth !== "Bearer " + secret)`. When `CRON_SECRET` is unset, the endpoint is unauthenticated. The shared demo tenant survives because its `expires_at` is NULL, which the predicate excludes.

No cron schedule is declared anywhere in the repository. Cadence for these endpoints is configured outside version control or not at all.

### 3.2 Reminder generation is client-driven

`Scanner.runReminderScan()` calls `scanForCriticalMemories()` with no argument, so the scan is global. Without a `userId` it returns counts and never generates. The only generation path is `ReminderEngine.checkAndGenerate(userId)`, whose sole caller is `GET /api/reminders/check`, polled by the frontend every `REMINDER_POLL_INTERVAL_MS = 60000`. Reminders are produced by an active browser session, not by a scheduler.

### 3.3 Dormant in-process tasks

`tasks/decay-scan.ts`, `tasks/reminder-dispatch.ts`, and `tasks/sandbox-sweep.ts` each export `start*` and `stop*` functions built on `setInterval` with `.unref()` and an immediate first run. No reviewed entry point (`src/index.ts`, `src/worker.ts`, `api/index.ts`, the cron handlers) invokes any `start*` function. They are dormant.

Their logic differs materially from the live paths:

- **Decay task.** Interval hardcoded to 4 hours. One set-based `UPDATE` computing `strength * POWER(1 - rate, days)` where rate is derived from importance with `<= 3` mapped to the low rate, applied only to rows with `strength > 0.001` and idle longer than 86400 seconds. No rounding, no threshold-crossing detection. Its follow-up statistics query uses `criticalThreshold` as the fading lower bound, which matches `categorize()` correctly, unlike `BucketStore.countByCategory`.
- **Reminder task.** Interval derived from `config.reminder.checkIntervalHours` (24 hours). Selects on **stored** strength in `[0.1, 0.4)`, excluding forgotten memories that `ReminderEngine` includes. Rate limit is a hardcoded SQL `interval '24 hours'` and additionally requires `action_taken IS NULL`. It inserts `memories` JSONB using the key `label`, while `deserializeReminderMemories` filters on `canonical`. Reminders written by this task therefore deserialize to an empty memory array.
- **Sandbox task.** Interval 5 minutes. Excludes the shared sandbox by email explicitly and performs a manual cascade through embeddings, bucket items, relationships by canonical label, buckets, documents, then users.

### 3.4 Four decay implementations

| Path | Rate source | Scope | Rounding | Crossings |
|---|---|---|---|---|
| `DecayEngine.runDecayScan` | stored `decay_rate` | all rows, per-row UPDATE | 4 dp | yes |
| `scripts/run-decay-scan.ts` | stored `decay_rate` | all rows, per-row UPDATE | 4 dp | yes, printed |
| `tasks/decay-scan.ts` | importance, `<=3` low | idle > 24 h, single UPDATE | none | no |
| `injection/retriever.ts` | importance, `<=3` low | per candidate, read-only | none | no |

`npm run decay-scan` is the only in-repo decay invocation. It calls `initPool()` without `initializeDependencies()`, prints scanned and updated counts, the category distribution, and every crossing, and exits 1 on failure.

## 4. Alternative AWS SAM stack

`backend/infrastructure/template.yaml` defines a complete parallel deployment. It is not the live path.

Globals set `Timeout: 30`, `MemorySize: 512`, `Runtime: nodejs20.x`, `Architectures: [x86_64]`. Seven functions are declared: `ingest` (Bedrock invoke plus S3 read and CRUD, `POST /api/ingest`), `retrieve` (Timeout 15, Memory 1024, `POST /api/retrieve`), `inject` (Timeout 10, `POST /api/inject`), `process` (`POST /api/process`), `decay` (Timeout 300, Memory 1024, `rate(6 hours)`), `reminder` (`rate(4 hours)`), and `auth` (Timeout 5, Memory 256).

Two S3 buckets are provisioned with versioning, AES256 encryption, and full public access blocking. Storage expires noncurrent versions after 30 days and aborts incomplete multipart uploads after 7. Backups expire objects at 365 days and noncurrent versions at 90.

API Gateway uses a JWT Lambda authorizer by default, CORS `AllowOrigin: '*'`, access logging to a 30-day log group, metrics enabled, and throttling at 50 requests per second with burst 100. SQS provides a processing queue (visibility 180 s, retention 86400 s, redrive `maxReceiveCount: 3`) and a KMS-encrypted dead-letter queue with 14-day retention.

Four defects make this stack non-deployable or non-functional as written:

1. `AuthFunction` declares `CodeUri: functions/auth`. That directory does not exist in the repository, so packaging fails.
2. `EmbeddingDimension` defaults to **1536** while `init-db.sql` declares `VECTOR(1024)` and `config.ts` defaults to 1024.
3. Neither queue is wired to any function. No SQS event source mapping and no SQS IAM policy appears in the template. The queues are provisioned and unused.
4. The authorizer identity regex is `^Bearer [-0-9a-zA-z\\.]*$`. The range `A-z` spans ASCII 65 to 122, admitting `[ \ ] ^ _ \`` alongside letters.

The two handler implementations that do exist (`ingest`, `retrieve`) call Bedrock directly and re-implement chunking, extraction, and retrieval inline. They bypass the multi-provider router, the extraction quality gates, the correlation engine, and the forgetting budget. The retrieve handler filters vector similarity above 0.3 and scores lexical hits by rank decay `1 - (i/n) * 0.5`, merging additively with no graph traversal.

### 4.1 deploy.sh

The script runs under `set -euo pipefail` and supports `deploy`, `validate`, `build`, `status`, `rollback`, `delete`, and `outputs`. Region comes from `AWS_REGION` (default `us-east-1`), environment from `NODE_ENV` (default `production`), stack name is `contextos-${ENVIRONMENT}`, and the artifact bucket is `contextos-deploy-${ENVIRONMENT}`.

`build_functions` compiles the shared tree with `npx tsc --project tsconfig.json`, then per function compiles `handler.ts` with `2>/dev/null || true`, copies the function's `package.json`, installs production dependencies, copies shared modules (`memory`, `storage`, `ingestion`, `injection`, `agent`, `models`, `types`, `utils`, `config.ts`, `database.ts`) from `../dist` into `func_dist/src/`, and zips.

`deploy_stack` prefers `params-${ENVIRONMENT}.json`; absent that it passes inline overrides and generates a JWT secret with `openssl rand -base64 32`. It creates a change set with `CAPABILITY_IAM CAPABILITY_AUTO_EXPAND`, treats a FAILED status containing "didn't contain changes" as a clean no-op, otherwise prints the change table and executes.

Three `|| true` guards suppress real failures: handler compilation, the change-set wait, and the stack wait. `log_success "Stack deployed successfully"` prints unconditionally after the wait chain, so a failed deployment reports success. `cleanup` runs on `trap EXIT` and removes the packaged template, zips, and per-function `dist` directories.

## 5. Environment variable reference

`config.ts` parses `process.env` once through a Zod schema with `safeParse`. On failure it prints `fieldErrors` and calls `process.exit(1)`. Numbers coerce; booleans accept `true|1|yes` except the `*_ENABLED` provider flags and `BEDROCK_ENABLED`, which treat anything other than `false` as true. Provider aliases normalize (`gemini|googleai|google-ai` to google, `nim|nvidia-nim` to nvidia, `samba|samba-nova` to sambanova).

**Server and database**

| Variable | Default |
|---|---|
| `NODE_ENV` | `development` (enum: development, production, staging, test) |
| `PORT` | 3001 |
| `COCKROACH_CONNECTION_STRING` | `postgresql://root@localhost:26257/contextos?sslmode=disable` |
| `DB_POOL_MAX` / `DB_MAX_CONNECTIONS` | 20 / 20 (clamped 10 to 20) |
| `DB_POOL_IDLE_TIMEOUT_MS` | 30000 (clamped 10000 to 60000) |
| `DB_CONNECTION_TIMEOUT_MS` | 20000 (clamped 15000 to 30000) |
| `DB_STATEMENT_TIMEOUT_MS` | 30000 (clamped 10000 to 60000) |
| `CORS_ORIGIN` / `CORS_FRONTEND_URL` | `*` / `http://localhost:3000` |
| `LOG_LEVEL` | `info` |

**Auth and sandbox**

| Variable | Default |
|---|---|
| `JWT_SECRET` | dev string, minimum 32 chars |
| `JWT_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` | `24h` / `7d` |
| `BCRYPT_ROUNDS` | 12 |
| `DEV_BYPASS_AUTH` | false |
| `DEV_BYPASS_TOKEN` / `DEV_BYPASS_EMAIL` | `dev-bypass-token` / `demo@contextos.local` |
| `SANDBOX_SHARED_EMAIL` | `shared-demo@contextos.local` |
| `SANDBOX_SHARED_ENABLED` | true |
| `SANDBOX_TTL_MINUTES` | 60 |

**AWS and Bedrock**

| Variable | Default |
|---|---|
| `AWS_REGION` / `BEDROCK_REGION` | `us-east-1` |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | empty (Bedrock disabled without both) |
| `S3_BUCKET_NAME` | `contextos-dev` |
| `BEDROCK_ENABLED` | true unless literally `false` |
| `BEDROCK_MODEL_ID` | `anthropic.claude-3-5-sonnet-20241022-v2:0` |
| `BEDROCK_EMBEDDING_MODEL_ID` | `amazon.titan-embed-text-v2:0` |
| `BEDROCK_EXTRACTION_MODEL_ID` | empty, falls back to chat model |
| `BEDROCK_REQUEST_TIMEOUT_MS` | 90000 |
| `BEDROCK_MAX_TOKENS` / `BEDROCK_EXTRACTION_MAX_TOKENS` | 4096 / 4096 |
| `BEDROCK_EXTRACTION_TEMPERATURE` | 0.2 |

**AI routing**

| Variable | Default |
|---|---|
| `AI_DEFAULT_PROVIDER` | empty, resolves to first available |
| `AI_FALLBACK_PROVIDERS` | `sambanova,mistral,groq,nvidia,bedrock` |
| `AI_STRICT_MODE` | false |
| `AI_CHAT_MODEL` / `AI_EXTRACTION_MODEL` / `AI_EMBEDDING_MODEL` | empty, resolved per task |
| `AI_REQUEST_TIMEOUT_MS` | 90000 |
| `AI_MAX_RETRIES` / `AI_RETRY_DELAY_MS` | 1 / 700 |
| `AI_PROVIDER_COOLDOWN_MS` | 45000 |
| `AI_MIN_CONCEPTS_TINY` / `SMALL` / `LARGE` | 1 / 3 / 10 |
| `AI_LARGE_DOCUMENT_WORDS` | 3000 |
| `AI_RELATIONSHIP_TYPING_ENABLED` / `MAX_CALLS` | false / 20 |

Per-provider blocks exist for google, groq, sambanova, mistral, nvidia, ollama, and openai, each with `*_ENABLED`, `*_API_KEY`, `*_BASE_URL`, `*_CHAT_MODEL`, `*_EXTRACTION_MODEL`, `*_EMBEDDING_MODEL`, `*_EMBEDDING_DIMENSION` (1024), `*_JSON_MODE` (true only for google), `*_TIMEOUT_MS` (90000), `*_MAX_RETRIES` (1), `*_RETRY_DELAY_MS` (700). NVIDIA accepts `NVIDIA_NIM_API_KEY` or `NVIDIA_API_KEY`. Ollama defaults to disabled at `http://localhost:11434`.

`agent/provider-config.ts` reads env independently with **different fallbacks**: timeout 60000, retries 2, delay 500. It also accepts alias keys `GOOGLE_AI_API_KEY`, `GEMINI_API_KEY`, and `SAMBA_API_KEY` that the Zod schema does not declare.

**Embedding, extraction, memory**

| Variable | Default |
|---|---|
| `EMBEDDING_DIMENSION` / `CONCURRENCY` / `TEXT_MAX_LENGTH` | 1024 / 4 / 8000 |
| `MAX_CONTEXT_MEMORIES` | 20 |
| `MIN_CHUNK_TOKENS` / `MAX_CHUNK_TOKENS` | 150 / 250 |
| `MAX_DOCUMENT_TOKENS_SINGLE_CALL` | 200000 |
| `MAX_CONCEPTS_PER_DOCUMENT` / `MIN_CONCEPT_IMPORTANCE` | 80 / 4 |
| `EXTRACTION_RETRY_COUNT` / `RETRY_DELAY_MS` | 2 / 1500 |
| `EXTRACTION_EXISTING_MEMORY_LIMIT` | 40 |
| `EXTRACTION_MAX_RELATED_PER_CONCEPT` | 4 |
| `EXTRACTION_SECTION_CONCURRENCY` / `SECTION_CHAR_CAP` | 2 / 8000 |
| `EXTRACTION_SINGLE_CALL_CHAR_THRESHOLD` | 6000 |
| `EXTRACTION_MIN_SECTION_CHARS` / `MAX_SECTIONS` | 500 / 20 |
| `EXTRACTION_MAX_OUTPUT_TOKENS` | 4096 |
| `DEFAULT_DECAY_RATE` / `HIGH` / `LOW` | 0.15 / 0.10 / 0.20 |
| `STRONG` / `FADING` / `CRITICAL` / `FORGOTTEN_THRESHOLD` | 0.7 / 0.4 / 0.4 / 0.1 |
| `RETAIN_WEIGHT` / `ACCESS_BOOST_WEIGHT` | 0.7 / 0.3 |
| `SCORER_SEMANTIC` / `STRENGTH` / `RECENCY_WEIGHT` | 0.45 / 0.30 / 0.25 |
| `SCORER_RECENCY_DECAY_FACTOR` / `TIE_BREAK_THRESHOLD` | 0.1 / 0.05 |
| `CONNECTIVITY_SCORE_WEIGHT` | 0.12 |
| `REMINDER_CHECK_INTERVAL_HOURS` / `MIN_IMPORTANCE` / `MAX_TOPICS_SHOWN` | 24 / 7 / 5 |
| `RELATIONSHIP_CROSS_CHUNK_CONFIDENCE` | 0.7 |
| `RELATIONSHIP_SIMILARITY_MIN` / `MAX` | 0.6 / 0.99 |
| `CORRELATION_ENABLED` / `MIN` / `STRONG_SIMILARITY` | true / 0.7 / 0.8 |
| `CORRELATION_MAX_LINKS_PER_CONCEPT` / `MAX_EDGES_PER_DOCUMENT` / `DOCUMENT_TOP_N` | 5 / 150 / 10 |
| `CONVERSATION_IDLE_TIMEOUT_MS` | 900000 |

**Read outside the Zod schema**

`GITHUB_DISPATCH_TOKEN`, `GITHUB_REPO`, `GITHUB_WORKFLOW_FILE`, `CRON_SECRET`, `FILE_ENCRYPTION_KEY` (falls back to `JWT_SECRET`, then a literal insecure default), `WORKER_POLL_INTERVAL_MS` (3000), and the platform-supplied `VERCEL`.

## 6. Automated testing protocol

`backend/jest.config.ts` uses the `ts-jest` preset in a node environment, roots at `<rootDir>/tests`, and matches `**/*.test.ts` and `**/*.spec.ts`. The transform passes `tsconfig.json` with `isolatedModules: true`, which skips full type checking during test execution. Module aliases map `@/` to `src/` and `@tests/` to `tests/`.

Coverage collects `src/**/*.ts` and excludes `*.d.ts`, `src/scripts/**`, `src/index.ts`, `src/types/**`, and `src/models/**`. Global thresholds are branches 60, functions 70, lines 70, statements 70. Reporters are text, text-summary, lcov, and json. `testTimeout` is 10000 ms, `maxWorkers` is 50 percent, `clearMocks` and `restoreMocks` are true, `resetMocks` is false.

Scripts: `test` runs `jest --forceExit --detectOpenHandles`; `test:coverage` adds `--coverage`; `test:watch` runs in watch mode. `supertest` is a dev dependency, so route tests exercise HTTP handlers directly. Roughly thirty `*.test.ts` files cover agent, auth, ingestion, injection, integration, memory, routes, storage, and utils.

Four verification gaps are structural:

1. **No CI test execution.** `worker.yml` is the only workflow. Tests never run on push or pull request.
2. **Acceptance suites never run.** `ai-providers.acceptance.ts`, `correlation.acceptance.ts`, and `phase1.acceptance.ts` do not match `testMatch`. Neither do the scratch scripts in `tests/` (`test-full-pipeline.ts`, `dead-code-audit.ts`, `show-real-output.ts`, and similar), because `test-*.ts` is not `*.test.ts`.
3. **Lint and format commands cannot execute.** `package.json` declares `eslint src/ tests/` and `prettier --write`, but neither `eslint` nor `prettier` appears in `devDependencies`.
4. **Coverage blind spots.** `src/models/**` is excluded, so the malformed placeholder in `bucket.model.ts#buildBucketUpdateSet` sits outside measured coverage. The frontend has no test script and no test runner dependency.

Type verification is separate: `npm run typecheck:backend` and `npm run typecheck:frontend` from the root, both `tsc --noEmit`. The backend tsconfig excludes `tests`, `**/*.test.ts`, and `**/*.spec.ts`, so test files are type-checked only by the frontend-independent `ts-jest` transform, which with `isolatedModules` does not perform full checking. The frontend build is the only place where a type error blocks a deployment.

Runtime verification surfaces are `GET /api/health`, backed by `database.healthCheck()` issuing `SELECT 1` and returning `healthy`, `latencyMs`, and an optional error; `getPoolStats()` exposing total, idle, and waiting connection counts; and `checkAIHealth()`, which `dependencies.ts` binds to `checkProviderHealth` with a 5000 ms timeout across the resolved provider order, aggregating into `healthy`, `degraded`, or `unhealthy`.

## 7. Operational defect register

| Item | Location | Effect |
|---|---|---|
| Cron pool never initialized | `api/cron/decay-scan.ts`, `reminders.ts` | Both return 200 `{ok:true}` while doing zero work; scanner swallows the pool error |
| No cron schedule in repo | root `vercel.json` is `{}` | Cadence untracked; decay and reminder endpoints may never fire |
| Reminder cron cannot generate | `Scanner.runReminderScan` without userId | Counts only; generation depends on a polling browser |
| Dispatch debounce set before fetch | `tasks/github-dispatch.ts` | Failed dispatch still blocks retries for 10 s |
| Dispatch ref hardcoded | same | Always dispatches `main` |
| No job reaper | `worker.ts` | Jobs killed at the 15-minute ceiling stay `processing` forever |
| Failed jobs terminal | `worker.ts` | No retry, no dead letter on the live path |
| Dormant task modules | `tasks/*.ts` | Three schedulers exported, never started |
| Reminder task JSONB key mismatch | `tasks/reminder-dispatch.ts` | Writes `label`; deserializer requires `canonical`; memories read back empty |
| SAM auth function missing | `template.yaml` | `functions/auth` absent; packaging fails |
| SAM dimension mismatch | `template.yaml` | 1536 default against a `VECTOR(1024)` column |
| SAM queues unwired | `template.yaml` | No event source or IAM policy references either queue |
| Deploy failures masked | `deploy.sh` | Three `\|\| true` guards; success printed unconditionally |
| Lint and format unavailable | `backend/package.json` | Binaries not installed |
| Tests never run in CI | `.github/workflows/` | Only the worker workflow exists |