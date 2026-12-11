# ContextOS Security Reference

## 1. Server authentication surface

`authMiddleware` in `backend/src/auth/middleware.ts` is the only gate applied to protected routes. It is mounted per route, not globally. Its rejection sequence is exact:

| Condition | Status | Body |
|---|---|---|
| Missing `Authorization` header | 401 | `{"error":"Authorization header required"}` |
| Header not two space-separated parts, or first part not `Bearer` | 401 | `{"error":"Authorization header must be: Bearer <token>"}` |
| Empty token | 401 | `{"error":"Token is empty"}` |
| Dev bypass active but demo user unresolvable | 401 | `{"error":"Dev bypass enabled but demo user missing","details":"Run: npx ts-node src/scripts/seed-demo.ts ..."}` |
| `verifyToken` returns null | 401 | `{"error":"Invalid or expired token"}` |
| Unexpected throw | 500 | `{"error":"Authentication error"}` |

The `TokenExpiredError` and `JsonWebTokenError` branches inside the middleware are unreachable. `verifyToken` in `backend/src/auth/tokens.ts` catches both internally and returns null, so the null branch always fires first.

**Token contract.** `generateToken` signs `{userId, email}` with `config.auth.jwtSecret`, `expiresIn` from `config.auth.jwtExpiresIn` (default `24h`), issuer `contextos-backend`, audience `contextos-client`. `verifyToken` enforces issuer and audience and requires both claims present. The `algorithms` verify option is never set, so the library default HMAC family applies rather than a pinned algorithm. `refreshToken`, `decodeTokenUnsafe`, `getTokenExpiration`, `isTokenExpired`, and `getTokenRemainingSeconds` are exported and unused by any route. There is no refresh endpoint, no server-side revocation, and no logout handler; logout is purely client-side token deletion. A stolen token remains valid until expiry.

**Dev bypass.** `DEV_BYPASS_AUTH`, `DEV_BYPASS_TOKEN`, and `DEV_BYPASS_EMAIL` are read at module load with defaults `false`, `dev-bypass-token`, and `demo@contextos.local`. When enabled, presenting the literal bypass token resolves or creates the demo user with `password_hash = "dev-bypass-no-login"` and display name `Vera Lindqvist`, cached for the process lifetime. The bypass value is a static shared secret, not per-user.

**Dead authorization surface.** `requireRole(...roles)` reads `tokenPayload.role`, but `generateToken` never writes a role claim, so any mounted use would return 403 for every authenticated caller. `optionalAuthMiddleware` and `rateLimitByUser` are exported and mounted nowhere.

**Password policy.** `hashPassword` rejects empty input and lengths above 72 (the bcrypt ceiling) and hashes at `config.auth.bcryptRounds` (12). `verifyPassword` returns false on empty inputs or any throw. Registration validates 8 to 128 characters via `validateUserCreate`, so passwords of 73 to 128 characters pass validation and then throw inside `hashPassword`, surfacing as a 500. `validatePasswordStrength` (uppercase, lowercase, digit requirements) is exported and never called by any route.

**Rate limiting.** `rateLimitByKey` is an in-process `Map` with an unref'd `setInterval` sweeper at `min(windowMs, 60000)`. It emits `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and returns 429 with `{"error":"Too many requests","details":"Please slow down and try again shortly."}`. It guards exactly three routes: `POST /users/register` (5 per hour per IP), `POST /users/login` (8 per 15 minutes per IP plus email), and `POST /demo/start` (100 per hour per IP). State is per Vercel instance and not shared. No other endpoint, including `POST /chat` and `POST /documents/upload`, is rate limited.

`applySecureHeaders` sets `Cache-Control: no-store`, `Pragma: no-cache`, and `X-Content-Type-Options: nosniff` on all five user routes only.

## 2. Authorization and tenant isolation

Ownership enforcement is inconsistent across resources. The verified matrix:

| Resource | Read scoping | Write scoping |
|---|---|---|
| sessions | `belongsToUser` on get, patch, delete | enforced |
| documents | every query filters `user_id = $1::uuid` | enforced, including job lookup by `job_id AND user_id` |
| memories | `getAllBuckets`, `getBucketById`, `getMemoriesByDocumentId` all take userId | PATCH and DELETE pre-check ownership, then call `updateBucket` / `deleteBucket` which filter on `bucket_id` alone |
| reminders, contradictions (read) | `getActiveReminders`, `getAllReminders`, `getUnresolvedContradictions` filter `user_id` | enforced |
| reminders, contradictions (write) | n/a | `dismissReminder`, `takeAction`, `resolveContradiction` filter by primary key only |
| chat sessions | `sessionStore.exists` has no user predicate | any authenticated holder of a valid session UUID can append messages and read history |
| buckets (reinforcement) | n/a | `StrengthTracker.onAccess` and `onMultiAccess` UPDATE by `bucket_id` with no user predicate |
| embeddings, relationships (delete) | n/a | `deleteEmbedding` and `deleteByBucket` filter by `bucket_id` only, behind an ownership pre-check |

Three cross-tenant write paths follow directly. An authenticated caller who knows or guesses a reminder UUID can dismiss it or apply an action to it. The `boost` action then calls `onAccess(bucketId, Date.now())`, writing strength 1.0 to an arbitrary bucket regardless of owner. Contradiction resolution behaves identically. The chat path allows transcript injection into a foreign session, though retrieval stays scoped to the caller, so stored memories do not leak across tenants through that route.

Aggregate endpoints leak cross-tenant statistics. `GET /settings` and `GET /memories/stats` return `averageStrength` computed by `StrengthTracker.bulkStatus()`, which selects every bucket for every user. `GET /export/memories` reports `counts.embeddings` from a global `COUNT(*)`. `GET /export/stats` mixes per-user totals with a global embedding count and `s3Client.getStorageUsage()`, which lists the entire bucket.

**Identifier validation.** A strict UUID pattern (`version nibble 1 to 5, variant 89ab`) gates inputs in `worker.ts`, `pipeline.ts`, `chat.routes.ts`, and the store layer. `sessions.routes.ts` does not validate `:sessionId` before casting, so a malformed identifier reaches PostgreSQL and returns 500 rather than 404. `memories.routes.ts` relies on internal store validation, which returns null and yields 404.

**Query construction.** Every statement is parameterized. Dynamic column lists are assembled only from fixed patch-key maps in `worker.updateJob`, `documents.routes.updateJob`, and `BucketStore.buildUpdateSet`, never from request data. Lexical search interpolates user terms solely as bound `ILIKE` parameters, but `BucketStore.searchBuckets` and `buildFilterWhere` wrap the raw term in `%...%` without escaping `%`, `_`, or backslash, so search input acts as a wildcard pattern. The retriever's `uniqueTerms` strips those` sanitizer removes those characters before its own ILIKE queries; the memories API search does not.

## 3. Secret and credential handling

`config.ts` parses the environment once through a Zod schema and exits on structural failure. Security-relevant defaults are the risk: `JWT_SECRET` falls back to the literal `dev-jwt-secret-key-at-least-32-chars-long-for-local`, AWS keys default to empty strings (disabling Bedrock), and provider keys default empty (disabling each provider). `COCKROACH_CONNECTION_STRING` defaults to `sslmode=disable`, so a deployment that omits the variable connects without TLS.

`FILE_ENCRYPTION_SECRET` in `documents.routes.ts` resolves as `FILE_ENCRYPTION_KEY`, else `JWT_SECRET`, else the literal `contextos-insecure-file-secret`. This couples file encryption key material to the token signing secret and provides a hardcoded last resort.

The AES-256-GCM path (`encryptBuffer`, `decryptBuffer`) derives a 32-byte key with `scryptSync(secret, salt, 32)`, uses a 16-byte salt, 12-byte IV, and 16-byte auth tag, serialized as four dot-joined base64 segments. It is applied only inside `processDocumentAsync`, which no route invokes, and `decryptText` activates only on an `enc:v1:` prefix that no live writer produces. The encryption code is present and unreachable.

AWS credentials are passed explicitly to the S3 and Bedrock clients from config; the ambient credential chain is not used. Backup downloads use 24-hour presigned GET URLs. `.env.example` contains placeholders only. `.cursor/mcp.json` ships a redacted cluster identifier. `infrastructure/mcp/cockroachdb-mcp-config.json` declares `allowedOperations` including INSERT, UPDATE, and DELETE against the live cluster for connected coding agents; its `security` block (requireAuth, maskSensitiveData, auditLogging) is configuration metadata for an external MCP server, not an application-enforced control.

`deploy.sh` generates a JWT secret with `openssl rand -base64 32` when neither a params file nor `JWT_SECRET` supplies one, and passes the connection string through the environment. Three `|| true` guards can mask packaging and deployment failures.

## 4. Client-side credential handling

`frontend/src/api.ts` stores the bearer token in web storage. `setToken(token, remember)` writes `localStorage` when remember is true and `sessionStorage` otherwise, clearing the other store. `getToken` reads session first, then local, then the build-time `VITE_DEV_BYPASS_TOKEN`. The user object is serialized alongside under `contextos.user`. Tokens in web storage are readable by any script executing in the origin, so a cross-site scripting flaw yields immediate account takeover; no httpOnly cookie path exists anywhere in the codebase.

`isTokenExpired` decodes the JWT payload client-side with base64url handling and a 15-second skew, purely for UX. No signature verification occurs client-side, which is correct for a display-only check. On any 401 for `/users/me`, login, register, or demo start, or a 404 on `/users/me`, the client clears storage and dispatches `UNAUTHORIZED_EVENT`.

`useAuth.ts` adds a sandbox heal loop: on unauthorized events or missing tokens with a demo marker, it calls `POST /demo/start` and persists the returned token and user, including into `localStorage` under `contextos.demo` and `contextos.demo.token`. When `VITE_DEV_BYPASS === "true"` at build time, the hook writes the literal `dev-bypass-token` and a fabricated user into storage on module load.

`ProtectedRoute.tsx` gates rendering on `isAuthenticated` plus `isTokenExpired`, showing a restoring state while `api.auth.me()` validates the session server-side.

## 5. Input validation and the injection surface

Validators live in `models/`. Email must match `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` and stay within 254 characters. Display names cap at 80. Chat messages cap at 100000 characters, session identifiers at 255. Session titles cap at 500. Memory updates accept only `canonical` (non-empty string), `importance` (1 to 10), and `conceptType` (seven-value whitelist). Reminder actions are whitelisted to `keep_active`, `archive`, `boost`. Settings accepts seven numeric fields with explicit ranges. Uploads pass a multer filter allowing thirteen MIME types or fifteen extensions, the extension list including `.env` and `.sh`, with a 50 MB ceiling and a single-file limit.

Extraction input is sanitized defensively: labels capped and stripped of bullets, numbering, and trailing punctuation; definitions capped at 2000 characters; fragment and restatement heuristics reject low-quality concepts; related labels are whitelisted against emitted and existing labels. The worker re-validates pipeline output with UUID regexes and unit clamps before persisting job results.

The residual injection surface is prompt-level. Ingested document text, filenames, and extracted definitions flow into extraction prompts and later into the chat system prompt memory block. `BASE_SYSTEM_PROMPT` mitigates with hard rules (intent first, no fabrication, source discipline, relevance gate), and `buildDocumentExtractionPrompt` includes grounding rules forbidding outside knowledge. No sanitization or escaping of retrieved memory text occurs before injection, and filenames are interpolated into prompts verbatim. These are behavioral instructions to the model, not enforced controls.

## 6. Sandbox and demo isolation

Sandbox users carry `is_sandbox`, `expires_at`, and `upload_count`. Non-shared sandboxes consume an atomic upload quota of three via a conditional UPDATE. The shared sandbox (`SANDBOX_SHARED_EMAIL`, default `shared-demo@contextos.local`) is exempt, has `expires_at = NULL`, and is returned identically to every caller of `POST /demo/start` with a 365-day token. All anonymous demo traffic therefore shares one tenant by design, and its data commingles.

Expiry is enforced by two paths. The cron endpoint deletes expired sandbox users in one statement, guarded only when `CRON_SECRET` is set. The in-process task excludes the shared email and performs a manual cascade through embeddings, bucket items, canonical-keyed relationships, buckets, documents, then users. `uploaded_files` has no foreign key to users and no expiry column, so orphaned upload blobs survive both tenant deletion and sweep.

## 7. Transport, headers, and platform exposure

`app.ts` applies `helmet()` with defaults, single-origin CORS with credentials, and 10 MB body limits. The frontend is served by a separate Vercel project, so helmet headers do not reach browser HTML; only API responses carry them.

Unauthenticated endpoints are `GET /api/health`, `/live`, `/ready`, `/providers`, and `POST /demo/start`. Health responses disclose provider order, default and fallback providers, embedding dimension, pool counts, and the S3 bucket name with availability. The two lifecycle cron endpoints (`decay-scan`, `reminders`) accept any method, carry no authentication, and return success while performing no work because they never initialize the database pool.

The alternate SAM stack, not deployed, sets API Gateway CORS `AllowOrigin: '*'` and a JWT authorizer identity regex of `^Bearer [-0-9a-zA-z\\.]*$`, whose `A-z` range admits punctuation. Its Lambda handlers emit `Access-Control-Allow-Origin: *` on every response.

## 8. Cryptographic inventory

| Purpose | Primitive | Parameters |
|---|---|---|
| Password hashing | bcrypt | cost 12, 72-byte input ceiling |
| Session tokens | JWT HS256 family | 24h expiry, issuer and audience enforced, algorithm not pinned |
| File encryption (dead path) | AES-256-GCM | scrypt KDF, 16-byte salt, 12-byte IV, 16-byte tag |
| Content dedup | SHA-256 | hex digest over trimmed text |
| Database transport | TLS per connection string | default string sets `sslmode=disable` |

## 9. Logging and audit

Winston logs failed logins with email and client IP, rate-limit breaches with key and path, slow queries with a masked preview that collapses vector literals, and auth failures at debug level. Production error responses hide internals. There is no audit table, no request identifier propagation, and no log of memory reads or cross-tenant write attempts. The MCP configuration's audit claims describe an external tool, not the application.

## 10. Gap register

| Item | Location | Exposure |
|---|---|---|
| Reminder and contradiction writes unscoped | `reminder-engine.ts`, routes | Cross-tenant dismiss, action, resolve, and strength writes by identifier |
| Boost passes `Date.now()` as strength | `reminders.routes.ts` | Arbitrary bucket saturated to 1.0 |
| Chat session existence unscoped | `chat.routes.ts` | Foreign transcript read and write |
| Global aggregates in tenant endpoints | settings, memories stats, export | Cross-tenant averages, embedding counts, bucket-wide S3 usage |
| No token revocation or refresh | `tokens.ts` | Stolen tokens valid to expiry |
| JWT algorithm not pinned | `verifyToken` | Negotiation relies on library defaults |
| Dev bypass static token and defaults | middleware, config, `useAuth.ts` | Shared secret if flag left on |
| File key falls back to JWT secret then literal | `documents.routes.ts` | Weak or coupled key material |
| Default connection string disables TLS | `config.ts` | Plaintext database traffic if unset |
| ILIKE wildcards unescaped | `bucket-store.ts` | Search pattern injection |
| Token in web storage | `frontend/src/api.ts` | XSS yields bearer token |
| No global rate limit | `app.ts` | Unbounded chat and upload cost amplification |
| Cron endpoints unauthenticated | `api/cron/*` | Open invocation, two silently no-op |
| `uploaded_files` orphaned on tenant delete | schema, sweep | Residual blobs, no expiry |
| Password 73 to 128 chars | `user.model.ts` vs `password.ts` | Registration 500 |
| Health discloses infrastructure detail | `health.routes.ts` | Provider order, pool, bucket name public |
| SAM authorizer regex and wildcard CORS | `template.yaml`, Lambda handlers | Alternate stack only |