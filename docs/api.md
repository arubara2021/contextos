# ContextOS API Reference

## 1. Transport and global contract

All routes are mounted by `backend/src/app.ts` under `/api`. Middleware executes in fixed order: `helmet()`, `cors`, `express.json({limit:"10mb"})`, `express.urlencoded({extended:true,limit:"10mb"})`, a request-timing wrapper, the ten route groups, a 404 fallback, and a terminal error handler.

CORS is configured with `origin: config.cors.frontendUrl` (default `http://localhost:3000`), `credentials: true`, methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`, allowed headers `Content-Type, Authorization`, `maxAge: 86400`. Preflight is handled by the middleware; no route declares its own `OPTIONS` handler. `PUT` is advertised but no `PUT` route exists.

The timing wrapper replaces `res.end` and logs a warning when a request exceeds 5000 ms. It does not alter the response.

**Error envelope.** Every error response is a JSON object with an `error` string. Some routes add `details` (string or string array), `validTypes`, `validActions`, `updatableFields`, `code`, `provider`, `task`, or `path`. The terminal handler in `app.ts` computes `statusCode = err.statusCode || 500`; for status ≥ 500 it replaces the message with `"Internal server error"` and logs the stack; below 500 it passes `err.message` through. Outside production it appends `detail` and `stack`.

**Unmatched paths** return `404 {"error":"Not found","path":"<req.path>"}`.

There is no global rate limiter, no request identifier, no response compression, and no API versioning prefix.

## 2. Authentication and authorization

`authMiddleware` (`auth/middleware.ts`) is applied per route, not globally. Its rejection sequence:

| Condition | Status | Body |
|---|---|---|
| No `Authorization` header | 401 | `{"error":"Authorization header required"}` |
| Header not exactly two space-separated parts, or first part not `Bearer` | 401 | `{"error":"Authorization header must be: Bearer <token>"}` |
| Empty token | 401 | `{"error":"Token is empty"}` |
| Dev bypass enabled but demo user unresolvable | 401 | `{"error":"Dev bypass enabled but demo user missing","details":"Run: npx ts-node src/scripts/seed-demo.ts ..."}` |
| `verifyToken` returns null | 401 | `{"error":"Invalid or expired token"}` |
| Unexpected throw | 500 | `{"error":"Authentication error"}` |

The `TokenExpiredError` and `JsonWebTokenError` branches in the middleware are unreachable: `verifyToken` catches both internally and returns `null`, so the null branch fires first.

**Token contract** (`auth/tokens.ts`). `generateToken` signs `{userId, email}` with `config.auth.jwtSecret`, `expiresIn: config.auth.jwtExpiresIn` (24h), `issuer: "contextos-backend"`, `audience: "contextos-client"`. `verifyToken` enforces both issuer and audience and requires `userId` and `email` in the decoded payload. `refreshToken`, `decodeTokenUnsafe`, `getTokenExpiration`, `isTokenExpired`, and `getTokenRemainingSeconds` are exported but no route calls them. **There is no refresh endpoint.** `JWT_REFRESH_EXPIRES_IN` is parsed into config and never used.

**Dev bypass.** When `DEV_BYPASS_AUTH` is truthy and the bearer token equals `DEV_BYPASS_TOKEN` (default `dev-bypass-token`), the middleware resolves `DEV_BYPASS_EMAIL` (default `demo@contextos.local`), creating that user with `password_hash = "dev-bypass-no-login"` and display name `Vera Lindqvist` if absent. The result is cached for the process lifetime.

**Role authorization.** `requireRole(...roles)` reads `tokenPayload.role`. No route uses it, and `generateToken` never writes a `role` claim. `optionalAuthMiddleware` and `rateLimitByUser` are likewise exported and unmounted.

**Rate limiting** (`rateLimitByKey`) is an in-process `Map` with a `setInterval` sweeper at `min(windowMs, 60000)`, unref'd. It sets `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-RateLimit-Reset` (epoch seconds) on every request it guards, and returns `429 {"error":"Too many requests","details":"Please slow down and try again shortly."}` on overflow. State is per instance and not shared across Vercel invocations.

**Ownership enforcement is inconsistent.** `sessions` routes call `belongsToUser` before every mutation. `documents` and `memories` routes scope their SQL by `user_id`. `chat` and `reminders` do not: `sessionStore.exists(sessionId)` has no user predicate, and `dismissReminder`, `takeAction`, and `resolveContradiction` filter by primary key only.

## 3. Endpoint inventory

| Method | Path | Auth | Limiter |
|---|---|---|---|
| POST | `/api/users/register` | no | 5 / hour / IP |
| POST | `/api/users/login` | no | 8 / 15 min / IP+email |
| GET | `/api/users/me` | yes | none |
| PATCH | `/api/users/me` | yes | none |
| PATCH | `/api/users/me/password` | yes | none |
| GET | `/api/sessions` | yes | none |
| POST | `/api/sessions` | yes | none |
| GET | `/api/sessions/:sessionId` | yes | none |
| PATCH | `/api/sessions/:sessionId` | yes | none |
| DELETE | `/api/sessions/:sessionId` | yes | none |
| POST | `/api/chat` | yes | none |
| GET | `/api/chat/:sessionId/history` | yes | none |
| POST | `/api/documents/upload` | yes | sandbox cap 3 |
| GET | `/api/documents/processing/:jobId` | yes | none |
| GET | `/api/documents` | yes | none |
| GET | `/api/documents/:documentId` | yes | none |
| GET | `/api/documents/:documentId/content` | yes | none |
| GET | `/api/documents/:documentId/memories` | yes | none |
| DELETE | `/api/documents/:documentId` | yes | none |
| GET | `/api/memories` | yes | none |
| GET | `/api/memories/stats` | yes | none |
| GET | `/api/memories/:bucketId` | yes | none |
| PATCH | `/api/memories/:bucketId` | yes | none |
| DELETE | `/api/memories/:bucketId` | yes | none |
| GET | `/api/reminders/check` | yes | none |
| GET | `/api/reminders` | yes | none |
| POST | `/api/reminders/:reminderId/dismiss` | yes | none |
| POST | `/api/reminders/:reminderId/action` | yes | none |
| GET | `/api/reminders/contradictions` | yes | none |
| POST | `/api/reminders/contradictions/:contradictionId/resolve` | yes | none |
| GET | `/api/settings` | yes | none |
| PATCH | `/api/settings` | yes | none |
| GET | `/api/export/memories` | yes | none |
| GET | `/api/export/conversations` | yes | none |
| POST | `/api/export/backup` | yes | none |
| GET | `/api/export/stats` | yes | none |
| GET | `/api/health` | no | none |
| GET | `/api/health/live` | no | none |
| GET | `/api/health/ready` | no | none |
| GET | `/api/health/providers` | no | none |
| POST | `/api/demo/start` | no | 100 / hour / IP |
| GET/POST | `/api/cron/decay-scan` | no | none |
| GET/POST | `/api/cron/reminders` | no | none |
| GET/POST | `/api/cron/sandbox-sweep` | optional bearer | none |

The three cron paths are discrete Vercel functions under `backend/api/cron/`, not Express routes. They accept any HTTP method because their handlers never inspect `req.method`.

## 4. Users

`POST /register` and `POST /login` set `Cache-Control: no-store`, `Pragma: no-cache`, `X-Content-Type-Options: nosniff`.

Validation lives in `models/user.model.ts`. Email must match `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` and be at most 254 characters. Password must be 8 to 128 characters. `displayName` at most 80. Failures return `400 {"error":"Validation failed","details":[...]}` with human-readable strings.

`register` checks `emailExists` (409 `{"error":"Email already registered"}`), hashes the password, calls `userStore.createUser`, and returns `201 {user, token}`. `UserStore.createUser` re-hashes `params.password` internally and ignores the supplied `passwordHash`, so the route's `hashPassword` call is redundant work at cost 12.

`login` returns the same 401 body for unknown email and wrong password. Failed attempts log email and IP.

`GET /me` returns `{user}` or 404 `{"error":"User not found"}`. `PATCH /me` accepts `email` and `displayName`; supplying neither yields `400` with `details: ["nothing to update ..."]`. The uniqueness check does not exclude the caller, so re-submitting one's own current email returns 409.

`PATCH /me/password` requires `currentPassword` and `newPassword`. A wrong current password returns `401 {"error":"Current password is incorrect"}`. Success returns `200 {"message":"Password updated successfully"}`.

`UserResponse` is exactly `{userId, email, displayName, createdAt, updatedAt}`. `passwordHash`, `isSandbox`, `expiresAt`, and `uploadCount` are never serialized. `validatePasswordStrength` (uppercase, lowercase, digit requirements) is exported but unused; only length is enforced.

## 5. Sessions

`POST /` accepts an optional `title`; over 500 characters returns `400 {"error":"Title must be 500 characters or less"}`. `validateSessionCreate` is imported but unused because it demands `body.userId`; the route uses `req.userId`. Response is `201 {sessionId, title, createdAt, updatedAt, messageCount}`.

`GET /` returns `{sessions, count}` where each session carries `lastMessage`, `lastMessageRole`, `lastMessageAt` from a `LEFT JOIN LATERAL` over `messages`.

`:sessionId` routes check `belongsToUser` and return `404 {"error":"Session not found"}` on foreign or missing identifiers. A missing parameter returns `400 {"error":"sessionId is required"}`. **No UUID format validation occurs here**; a malformed identifier reaches PostgreSQL and surfaces as `500`.

`PATCH` uses `validateSessionUpdate`, rejecting empty or over-long titles with `400 {"error":"Invalid request","details":"title must be a non-empty string (max 500 characters)"}`. `DELETE` returns `200 {"message":"Session deleted","sessionId"}`.

## 6. Chat

`POST /api/chat` validates via `validateChatRequest`: `message` non-empty string at most 100000 characters, `sessionId` non-empty string at most 255, optional `modelId` string. Failure returns `400 {"error":"Invalid request","details":"Required fields: message (string), sessionId (string)"}`. A non-UUID `sessionId` returns 404 before any database access.

Two execution paths exist. Messages matching `GREETING_RE` (at most 48 characters) or `IDENTITY_RE` (at most 60) take a greeting path that skips analysis, retrieval, assembly, and reinforcement. All other messages run query analysis, document-focus resolution, retrieval, assembly, prompt construction, and post-response reinforcement.

Model failure returns `502 {"error":"AI provider unavailable"}`, extended with `code`, `provider`, and `task` when the throw is an `AIError`, plus `detail` outside production. A response that is empty, under three characters, or identical to the current or a recent user message triggers one retry, then a canned fallback string.

Success returns `200` with `message`, `injectedMemories`, `memoryTrace`, `sourceDocuments`, `relatedDocuments`, `connectionConfidence`, `availableMemories`, `totalMemories`, `knowledgeBase`, `queryAnalysis`, and `processingStats`. `availableMemories` is capped at 8 with ranks continuing from the injected count. `totalMemories` is `contextBlock.totalCandidates`, not the sum of the two arrays. `processingStats.responseIngestion` is always `null`. The greeting path returns empty arrays, `intent: "chitchat"`, `specificity: 0`, and `budgetMax: 20` from a local constant rather than config.

`GET /:sessionId/history` returns `{sessionId, messages, count}`. It uses the same unscoped `exists` check, so any authenticated user holding a valid session UUID can read that session's transcript.

## 7. Documents

`POST /upload` uses `multer.memoryStorage` with `fileSize: 50 * 1024 * 1024` and `files: 1`. The filter accepts a request if the MIME type is in a thirteen-entry allowlist or the lowercased extension is in a fifteen-entry list that includes `.env` and `.sh`. `FORMAT_MAP` maps thirteen extensions; anything else resolves to `unknown`.

Sandbox owners that are not the shared demo account consume an atomic upload quota of 3; exhaustion returns `429 {"error":"Sandbox upload limit reached (3 files max)"}`.

The handler writes the raw bytes to `uploaded_files.content_base64`, inserts a `processing_jobs` row with `status 'queued'`, `stage 'uploaded'`, `progress 0`, patches `s3_key` to `dbupload:<fileId>`, and fires `triggerGitHubWorker()` without awaiting. It returns `202 {jobId, filename, fileType, format, sizeBytes, status: "processing"}`. The declared status is `processing` while the persisted row is `queued`, and no `s3Key` field is returned despite the frontend type declaring one.

Error mapping: unsupported type 415, oversize 413 `{"error":"File exceeds maximum size of 50MB"}`, missing file 400 `{"error":"No file provided"}`, zero-byte file 400 `{"error":"File is empty"}`, otherwise 500.

`GET /processing/:jobId` returns the full job row including `result` JSONB and `error`. Invalid UUID or foreign owner both yield 404 `{"error":"Processing job not found"}`.

`GET /` returns `{documents, count, storage}` where storage aggregates `SUM(octet_length(content))` for the caller only. Each document includes `domain`, defaulting to `"general"`.

`GET /:documentId` returns the document, up to 200 `raw_chunks` rows filtered by `document_id`, `chunkCount`, `relatedDocuments`, and `relatedDocumentCount`. `storage.storedIn` is `"s3"` when `s3_key` is set, otherwise `"database"`; `contentPreview` is the first 200 characters. `decryptText` passes content through unchanged unless it carries an `enc:v1:` prefix, which no live write path produces.

`GET /:documentId/content` returns the full text with `contentLength`. `GET /:documentId/memories` returns `{documentId, memories, count}` after verifying document ownership. `DELETE /:documentId` deletes with `RETURNING s3_key`, attempts a best-effort S3 delete, and returns `{message, documentId, s3Deleted}`.

`processDocumentAsync` is defined in this module and never invoked. It is the only code that encrypts and uploads a file copy to S3.

## 8. Memories

`GET /` accepts `type`, `minStrength`, `maxStrength`, `search`, `documentId`, `limit`, `offset`. An invalid `type` returns `400 {"error":"Invalid concept type","validTypes":[...]}`. `limit` is clamped to 200 with default 50; `offset` defaults to 0. Neither is validated for numeric parsing, so a non-numeric value produces a SQL error and a 500. Returned strength is the recomputed current value, not the stored column.

`GET /stats` aggregates per-user counts but derives `averageStrength` from `strengthTracker.bulkStatus()`, which scans every bucket for every tenant. `countByCategory` uses overlapping SQL bands, so `fadingCount` and `criticalCount` double-count the `[0.1, 0.4)` range.

`GET /:bucketId` returns `bucket`, `items`, `relationships`, `connections`, `connectivity`, `connectedDocuments`, and a 30-day `decayCurve`. Connection resolution attempts a UUID-based query first and falls back to canonical matching, both limited to 50 rows. The connectivity score is `0.5·min(1, degree/10) + 0.3·min(1, crossDocumentDegree/5) + 0.2·avgConfidence`, which differs from the retriever's weighting. The three fields `connections`, `connectivity`, and `connectedDocuments` are absent from the frontend's `MemoryDetailResponse` type.

`PATCH /:bucketId` accepts only `canonical`, `importance`, and `conceptType`, with specific 400 messages per field and `400 {"error":"No valid fields to update"}` when none survive. `strength` and `decayRate` are not writable through the API. Ownership is verified before the update, but `BucketStore.updateBucket` itself filters on `bucket_id` alone.

`DELETE /:bucketId` deletes the embedding and relationships without a user predicate, then deletes the bucket scoped to the caller.

## 9. Reminders, settings, export

`GET /reminders/check` is the only reminder generation path; it calls `checkAndGenerate(userId)` and returns `{hasReminders, reminder, criticalCount}`. `GET /reminders` returns active reminders unless `?all=true`.

`POST /:reminderId/action` requires a string `action` in `keep_active | archive | boost`; invalid values return 400 with `validActions`. For `boost`, each entry in `body.bucketIds` is passed to `strengthTracker.onAccess(bucketId, Date.now())`. The second parameter is the current strength, so the epoch millisecond value saturates the clamp and every boost sets strength to exactly 1.0.

Dismiss, action, and contradiction-resolve filter by primary key only, permitting cross-tenant writes by identifier.

`GET /settings` returns model metadata, memory limits, decay thresholds, scorer weights, reminder settings, and `currentStats`. `models.default` is `modelRouter.getDefaultModel()`, which returns a provider name rather than a model identifier.

`PATCH /settings` validates seven fields (`maxContextMemories` 1 to 100, `checkIntervalHours` 1 to 168, four weight/threshold fields 0 to 1), logs the accepted values, and returns `200 {"message":"Settings updated","updated":{...},"note":"Runtime changes apply to this session only..."}`. **Nothing is written to config, database, or process state.** The endpoint reports success while having no effect.

`GET /export/memories` and `GET /export/conversations` set `Content-Disposition: attachment` with timestamped filenames. The memories export filters relationships to the caller's buckets, but `counts.embeddings` comes from a global `COUNT(*)`. `POST /export/backup` uploads to `backups/<userId>/backup-<ts>.json` and returns a 24-hour presigned URL; S3 failure is swallowed and `downloadUrl` becomes `null`. Backup bucket strengths are stored values, unlike the memories export. `GET /export/stats` mixes per-user totals with a global embedding count and whole-bucket S3 usage.

## 10. Health, demo, cron

No health route requires authentication. `GET /` returns `status` of `"ok"`, `"degraded"`, or `"unhealthy"`, with `database`, `pool`, `ai`, and `storage` sections, responding 503 only when the database check fails. AI health is cached 30 seconds with single-flight refresh and an 8-second timeout; storage is cached 60 seconds with a 3-second timeout. `?refresh=1` forces an AI refresh only in development. The response omits `version`, `uptime`, and `environment` that the frontend type declares, and uses `uptimeSeconds` instead.

`GET /live` always returns 200. `GET /ready` returns 503 when the database is unhealthy or AI status is `"unhealthy"`. `GET /providers` returns the provider order and cached report.

`POST /demo/start` is unauthenticated and idempotent: it returns the same shared sandbox user for every caller, with a 365-day token, `expiresAt: null`, and `ttlMinutes: 0`. `UserStore.createSandboxUser` exists but no route exposes per-device sandbox creation.

The decay and reminder cron handlers call `initializeDependencies()` without `initPool()`. The first query throws, `Scanner` swallows it, and both return `200 {"ok":true}` having performed no work. `sandbox-sweep` initializes the pool correctly and checks `CRON_SECRET` only when that variable is set.

## 11. Defect register

| Item | Effect |
|---|---|
| `PATCH /settings` persists nothing | Reports success, no runtime or stored change |
| `sessionStore.exists` unscoped | Cross-tenant chat writes and history reads by session UUID |
| Reminder and contradiction mutations unscoped | Cross-tenant dismiss, action, resolve by identifier |
| `onAccess(bucketId, Date.now())` | Every boost saturates strength to 1.0 |
| Password ceiling mismatch | Validator allows 128, `hashPassword` throws above 72, yielding 500 |
| `PATCH /users/me` self-email check | Re-submitting one's own email returns 409 |
| Session routes lack UUID validation | Malformed identifiers surface as 500 instead of 404 |
| `countByCategory` overlapping bands | `fadingCount` and `criticalCount` double-count |
| Global aggregates in per-user endpoints | `averageStrength`, `counts.embeddings`, export storage leak cross-tenant totals |
| Upload response state | Returns `processing` while the row is `queued`; omits `s3Key` |
| Health response shape | `status: "ok"` and `uptimeSeconds` diverge from the frontend contract |
| Cron pool initialization | Two of three cron endpoints return success while doing nothing |
| Unused auth surface | `requireRole`, `optionalAuthMiddleware`, `rateLimitByUser`, refresh helpers unexposed |