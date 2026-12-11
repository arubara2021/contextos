# ContextOS Data Model

## 1. Schema inventory and bootstrap mechanics

Fourteen tables exist in the live database. Thirteen are declared in `backend/src/scripts/init-db.sql`. The fourteenth, `uploaded_files`, is created lazily at runtime by `ensureUploadFilesTable()` in `backend/src/api/documents.routes.ts` and is absent from the schema file. Any tooling that treats `init-db.sql` as the complete schema will miss it.

| Table | Primary key | Declared in | Role |
|---|---|---|---|
| `users` | `user_id` UUID | init-db.sql | identity root, tenancy anchor |
| `sessions` | `session_id` UUID | init-db.sql | conversation container |
| `messages` | `message_id` UUID | init-db.sql | chat transcript |
| `raw_chunks` | `chunk_id` UUID | init-db.sql | normalized text fragments |
| `buckets` | `bucket_id` UUID | init-db.sql | canonical memory unit |
| `bucket_items` | `item_id` UUID | init-db.sql | per-source evidence rows |
| `embeddings` | `embedding_id` UUID | init-db.sql | one vector per bucket |
| `relationships` | `relationship_id` UUID | init-db.sql | typed graph edges |
| `documents` | `document_id` UUID | init-db.sql | ingested source text |
| `reminders` | `reminder_id` UUID | init-db.sql | fading-memory advisories |
| `contradictions` | `contradiction_id` UUID | init-db.sql | conflict flags |
| `processing_jobs` | `job_id` UUID | init-db.sql | durable ingestion queue |
| `document_links` | composite (3 columns) | init-db.sql | document correlation graph |
| `uploaded_files` | `file_id` UUID | documents.routes.ts | transient upload blobs |

Every surrogate key is `UUID`. All except `processing_jobs.job_id` and `uploaded_files.file_id` carry `DEFAULT gen_random_uuid()`. Those two are supplied by `randomUUID()` in application code. `document_links` is the only table with a natural composite primary key and no surrogate identifier.

### 1.1 Bootstrap paths and their divergence

Two code paths apply the schema, and they behave differently on a populated database.

`database.ts#initDatabase()` first probes `information_schema.tables` for `users` in schema `public`. If present, it skips all DDL and only calls `initializeVectorIndex()`. This guard makes warm starts cheap and idempotent.

`scripts/init-db.ts` (invoked by `npm run db:init`) has no such guard. It reads the same file, splits, and executes every statement. Because the `ALTER TABLE ... ADD CONSTRAINT` statements lack `IF NOT EXISTS`, re-running this script against an initialized database produces a failure for each constraint that already exists. The script counts these as `failed`, prints them, and exits with code 1. It is a first-run provisioning tool, not a migration runner.

Both paths split the schema with `schema.split(";")`, trim, and drop fragments starting with `--`. This is a naive tokenizer. It is safe today only because the schema contains no procedural bodies, dollar-quoted strings, or semicolons inside literals. Introducing a function, trigger, or `DO` block will silently corrupt statement boundaries.

Both paths classify errors containing `already exists` or `duplicate` as skips. `database.ts` additionally treats a message containing both `relation` and `already exists` as a skip. Every other error aborts.

`scripts/init-db.ts#verifySchema()` checks ten tables: `buckets`, `bucket_items`, `embeddings`, `relationships`, `messages`, `raw_chunks`, `sessions`, `users`, `documents`, `reminders`. It does not verify `contradictions`, `processing_jobs`, `document_links`, or `uploaded_files`. A database missing the job queue table passes verification.

### 1.2 Additive migration structure

The schema file is written as a forward-only additive migration. Base `CREATE TABLE IF NOT EXISTS` statements establish the original single-user shape. A block of `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` statements then introduces multi-tenancy and later features:

- `users`: `is_sandbox`, `expires_at`, `upload_count`
- `buckets`: `user_id`, `document_id`
- `documents`: `user_id`, `content_hash`, `s3_key`, and later `domain`
- `raw_chunks`: `document_id`, plus `ALTER COLUMN message_id DROP NOT NULL`
- `relationships`: `user_id`, `source_bucket_id`, `target_bucket_id`, `metadata`

`content_hash` and `s3_key` appear in both the `CREATE TABLE documents` body and the `ALTER` block. This redundancy is deliberate: databases created before those columns existed receive them via `ALTER`, while fresh databases get them from `CREATE`. `ADD COLUMN IF NOT EXISTS` makes the second application a no-op.

Three backfill `UPDATE` statements follow the constraint block:

```sql
UPDATE buckets SET user_id = (SELECT user_id FROM users ORDER BY created_at ASC LIMIT 1) WHERE user_id IS NULL;
UPDATE documents SET user_id = (SELECT user_id FROM users ORDER BY created_at ASC LIMIT 1) WHERE user_id IS NULL;
UPDATE relationships r SET source_bucket_id = b.bucket_id FROM buckets b WHERE r.source_bucket = b.canonical AND r.source_bucket_id IS NULL;
```

Orphan memory and document rows are assigned to the earliest registered user. Relationship UUID endpoints are resolved by exact canonical-label equality. Two further statements propagate `user_id` onto relationships from either resolved endpoint. These backfills execute only inside the guarded path, which means they run exactly once, on the transition from an unowned database to an owned one.

The statement `DROP INDEX IF EXISTS idx_buckets_normalized` removes the original global unique key on `buckets.normalized`. It is replaced by two partial unique indexes described in section 5. This single drop is the structural boundary between the single-tenant and multi-tenant memory model.

### 1.3 Type mapping and value coercion

`pg` returns `BIGINT` and `COUNT(*)` as strings, `DOUBLE PRECISION` as number or string depending on the value, and `TIMESTAMPTZ` as a JavaScript `Date`. Every `mapRowTo*` function in `backend/src/models/` performs explicit coercion: `Number(row.strength)`, `Number(row.access_count)`, `new Date(row.last_accessed)`. Storage modules repeat these coercions defensively before arithmetic. No column relies on implicit driver typing for correctness.

UUID validation is enforced in application code before every parameterized query using a strict pattern:

```
/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
```

The version nibble is restricted to `[1-5]` and the variant to `[89ab]`. `gen_random_uuid()` produces version 4, which passes. Version 6, 7, and 8 identifiers would be rejected by every guard in the storage layer despite being valid UUIDs. This is a forward-compatibility constraint, not a current defect.

## 2. Identity and tenancy

### 2.1 users

```sql
user_id       UUID PRIMARY KEY DEFAULT gen_random_uuid()
email         VARCHAR(320) NOT NULL
password_hash VARCHAR(255) NOT NULL
display_name  VARCHAR(100) NOT NULL
created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
is_sandbox    BOOLEAN NOT NULL DEFAULT false
expires_at    TIMESTAMPTZ
upload_count  INT NOT NULL DEFAULT 0
```

Indexes: `idx_users_email` UNIQUE on `(email)`, and `idx_users_sandbox` on `(is_sandbox, expires_at) WHERE is_sandbox = true`. The partial index is sized to the sandbox population only and serves the sweep predicate exactly.

`users` is the referential root. Eight tables reference it with `ON DELETE CASCADE`: `sessions`, `buckets`, `documents`, `relationships`, `reminders`, `contradictions`, `processing_jobs`, `document_links`. Deleting a user row removes the entire tenant graph in one statement. The sandbox sweep in `api/cron/sandbox-sweep.ts` relies on this:

```sql
DELETE FROM users
WHERE is_sandbox = true AND expires_at IS NOT NULL AND expires_at <= now()
```

Column widths exceed application validation limits. `email` is `VARCHAR(320)` while `models/user.model.ts` enforces `MAX_EMAIL_LENGTH = 254`. `display_name` is `VARCHAR(100)` while the model enforces 80. The database is more permissive than the validator; rows written by any path that bypasses the model can hold values the API would reject.

`password_hash` holds bcrypt output at cost 12 (`BCRYPT_ROUNDS` default). The 60-character bcrypt digest fits comfortably in 255.

Sandbox semantics are encoded in three columns rather than a separate table. `UserStore.createSandboxUser()` sets `is_sandbox = true` and `expires_at = now() + ttlMinutes`. `getOrCreateSharedSandboxUser()` creates a row with `expires_at = NULL`, which the sweep predicate explicitly excludes, making the shared demo tenant permanent. On reuse it re-asserts `expires_at = NULL`.

Upload quota is enforced with a conditional update rather than a read-then-write:

```sql
UPDATE users SET upload_count = upload_count + 1
WHERE user_id = $1 AND is_sandbox = true AND upload_count < $2
RETURNING upload_count
```

Row-level locking under serializable isolation makes this atomic. A zero row count means the cap was reached. The cap is 3 for regular sandboxes; the shared sandbox is exempted in the route before this call.

`UserStore.deleteUser()` runs an explicit transaction that deletes messages by session id, then sessions, then reminders, then the user row. All of these are already covered by cascade. The manual deletes are redundant but harmless. Buckets, documents, and relationships are left to the cascade.

### 2.2 sessions

```sql
session_id    UUID PRIMARY KEY DEFAULT gen_random_uuid()
user_id       UUID NOT NULL REFERENCES users ON DELETE CASCADE
title         VARCHAR(500) NOT NULL DEFAULT 'New conversation'
created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
message_count INT NOT NULL DEFAULT 0
```

Indexes: `idx_sessions_user_id`, `idx_sessions_updated_at (updated_at DESC)`.

`message_count` is a denormalized counter maintained by `SessionStore.updateSessionActivity()`, which issues `SET updated_at = now(), message_count = message_count + 1`. There is no trigger. Any insert into `messages` that does not pair with this call drifts the counter permanently. `RawStore.storeMessage()` inserts a message without touching the counter, so the two write paths disagree on whether the counter is authoritative.

`title` is constrained to 500 characters in both the column and `validateSessionCreate`/`validateSessionUpdate`. `setTitleIfDefault()` performs a conditional rename that only fires when the title is still the literal default, empty, or null, preventing a late-arriving auto-title from overwriting a user-chosen one.

Session listing uses a lateral join for preview:

```sql
SELECT s.*, lm.content AS last_message, lm.role AS last_message_role, lm.timestamp AS last_message_at
FROM sessions s
LEFT JOIN LATERAL (
  SELECT content, role, timestamp FROM messages
  WHERE session_id = s.session_id ORDER BY timestamp DESC LIMIT 1
) lm ON true
WHERE s.user_id = $1 ORDER BY s.updated_at DESC
```

This executes one indexed lookup per session. The available index is `idx_messages_session_id` on `(session_id)` alone, so the `ORDER BY timestamp DESC LIMIT 1` requires a sort of that session's messages. A composite `(session_id, timestamp DESC)` index would convert each lateral probe into a single index descent. It does not exist.

`SessionStore.getDocumentId()` returns `null` unconditionally. Session-to-document association is not modeled.

### 2.3 messages

```sql
message_id UUID PRIMARY KEY DEFAULT gen_random_uuid()
session_id UUID NOT NULL REFERENCES sessions ON DELETE CASCADE
role       VARCHAR(20) NOT NULL
content    TEXT NOT NULL
timestamp  TIMESTAMPTZ NOT NULL DEFAULT now()
```

Indexes: `idx_messages_session_id`, `idx_messages_timestamp (timestamp DESC)`.

There is no `user_id` column. Ownership is derived by joining `sessions`. `RawStore.getTotalMessages(userId)` performs exactly that join. Any query that reads messages without the join is unscoped.

`role` has no `CHECK` constraint. The permitted set `user | assistant | system` lives in `models/message.model.ts`. `parseMessageRole()` maps any unrecognized value to `user`, so invalid data degrades silently rather than raising.

`content` is unbounded `TEXT`. The API validates a 100,000-character ceiling in `validateChatRequest`, and the Express body parser caps payloads at 10 MB. Neither is enforced at the storage layer.

## 3. Raw text layer

### 3.1 raw_chunks

```sql
chunk_id    UUID PRIMARY KEY DEFAULT gen_random_uuid()
message_id  UUID REFERENCES messages ON DELETE CASCADE   -- nullable
text        TEXT NOT NULL
metadata    JSONB
document_id UUID REFERENCES documents ON DELETE CASCADE  -- added by ALTER
```

Indexes: `idx_raw_chunks_message_id WHERE message_id IS NOT NULL` and `idx_raw_chunks_document_id WHERE document_id IS NOT NULL`. Both are partial, so rows lacking a given parent consume no index space for that access path.

This is a dual-parent table. A chunk belongs to a message or to a document. The `ALTER COLUMN message_id DROP NOT NULL` is what enables the document parent. There is no `CHECK` enforcing exclusive-or between the two parents. A row with both set, or neither set, is accepted by the database. Nothing in the write paths produces such a row, but nothing prevents it.

`metadata` JSONB carries the fields produced by `TextNormalizer.tagChunks()`: `role`, `source`, `session_id`, `timestamp`, `chunk_index`, `token_estimate`. Critically, `chunk_index` lives inside JSONB rather than in a column. Ordering by `chunk_id` therefore does not reconstruct document order, because version 4 UUIDs are random. Both `RawStore.getChunksByDocumentId()` and the document detail route order by `chunk_id`, which yields arbitrary fragment sequence. There is no index on `metadata->>'chunk_index'` and no generated column extracting it.

`RawStore.getChunksByDocumentId(documentId)` executes:

```sql
SELECT chunk_id, message_id, text, metadata FROM raw_chunks WHERE message_id = $1 ORDER BY chunk_id
```

The parameter is a document id but the predicate filters `message_id`. This method cannot return document chunks. The route handler `GET /api/documents/:documentId` issues the correct predicate (`WHERE document_id = $1::uuid ORDER BY chunk_id LIMIT 200`) and does not call the store method. The defect is confined to the unused store path.

### 3.2 documents

```sql
document_id  UUID PRIMARY KEY DEFAULT gen_random_uuid()
filename     VARCHAR(500) NOT NULL
file_type    VARCHAR(50) NOT NULL
content      TEXT
content_hash VARCHAR(64)
s3_key       VARCHAR(1000)
uploaded_at  TIMESTAMPTZ NOT NULL DEFAULT now()
user_id      UUID REFERENCES users ON DELETE CASCADE
domain       TEXT
```

Indexes: `idx_documents_uploaded_at (uploaded_at DESC)`, `idx_documents_user_id` partial, `idx_documents_s3_key` partial, `idx_documents_content_hash` partial, `idx_documents_user_content_hash` UNIQUE on `(user_id, content_hash)` where both are non-null, `idx_documents_user_uploaded_at (user_id, uploaded_at DESC)` partial, `idx_documents_domain` partial.

`content_hash` is the lowercase hex SHA-256 of the trimmed extracted text, computed as `createHash("sha256").update(content, "utf8").digest("hex")`. Sixty-four characters exactly fills the column. Deduplication is per user, enforced by the partial unique index, and defended at two levels. Both the worker and the upload route pre-select on `(user_id, content_hash)` before inserting. The route additionally catches the unique violation by name:

```ts
if (insertErr.message.includes("duplicate key") &&
    insertErr.message.includes("idx_documents_user_content_hash")) { /* re-select and mark duplicate */ }
```

This is the correct pattern under concurrency: the pre-select is an optimization, the index is the guarantee.

`content` holds the full extracted text inline on both live write paths. The worker inserts with `s3_key = NULL`. The upload route inserts with `s3_key` set to `uploads/<userId>/<timestamp>_<filename>` when S3 is available, and `NULL` otherwise. In both cases `content` is populated, so `s3_key` on this table is an auxiliary artifact pointer, not the primary storage locator.

That distinction matters because `processing_jobs.s3_key` uses the same column name for a different encoding. On the job table it holds `dbupload:<file_id>`, a pointer into `uploaded_files`. On the document table it holds an object key or null. The worker's locator parsing (`locator.startsWith("dbupload:")`) applies only to the job column.

Three document write paths exist in the codebase. The worker inserts inline with no S3 interaction. The route inserts inline and optionally uploads an encrypted copy to S3. `RawStore.storeDocument()` gates S3 on `S3_CONTENT_THRESHOLD = Infinity`, which makes its S3 branch unreachable; it always calls `storeDocumentInline()`, which writes no `user_id` and no `content_hash`. Neither live path calls `RawStore.storeDocument()`. It is a legacy entry point that would produce unowned, unhashed rows if used.

Encryption is asymmetric between write and read. `documents.routes.ts` defines `encryptBuffer()` using AES-256-GCM with a `scryptSync(secret, salt, 32)` derived key, a 16-byte salt, a 12-byte IV, and a 16-byte auth tag, serialized as four dot-separated base64 segments. This is applied to the S3 upload only. The read helpers `decryptText()` and `decryptBuffer()` recognize an `enc:v1:` prefix on `documents.content`, but no live write path produces that prefix. Decryption is therefore a passthrough for every row the current system writes. The key material is `FILE_ENCRYPTION_KEY || JWT_SECRET || "contextos-insecure-file-secret"`, which reuses the JWT signing secret for file encryption when the dedicated key is absent.

Storage accounting is inconsistently scoped. `RawStore.getStorageUsageFromDb()` sums `OCTET_LENGTH(content)` across all documents with no user filter. The route `GET /api/documents` computes the same aggregate with `WHERE user_id = $1::uuid`. The two report different numbers for the same tenant.

Deletion semantics are the most consequential detail on this table. `buckets.document_id` references documents with `ON DELETE SET NULL`, while `raw_chunks.document_id` and both `document_links` endpoints use `ON DELETE CASCADE`, and `processing_jobs.file_id` uses `SET NULL`. Deleting a document therefore removes its raw fragments and its correlation links, nulls the job reference, and **orphans its memories rather than deleting them**. Extracted buckets survive with `document_id = NULL`, retaining strength, importance, embeddings, and relationships. Document deletion is not memory deletion.

### 3.3 uploaded_files

```sql
file_id        UUID PRIMARY KEY
user_id        UUID NOT NULL
filename       TEXT NOT NULL
file_type      TEXT NOT NULL
format         TEXT NOT NULL
mime_type      TEXT NOT NULL
size_bytes     BIGINT NOT NULL
content_base64 TEXT NOT NULL
created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
```

Created by `ensureUploadFilesTable()`, memoized in a module-level promise so the DDL executes at most once per process. No foreign key to `users`. No index other than the primary key. No expiry column.

`content_base64` holds the raw uploaded bytes as base64, which inflates payload size by roughly one third. The multer limit is 50 MB (`MAX_UPLOAD_BYTES`), producing rows approaching 67 MB. This is the largest single-row payload in the system and the primary storage pressure point on the live path.

Lifecycle is explicit rather than time-based. The row is written during upload, referenced by `processing_jobs.s3_key` as `dbupload:<file_id>`, read once by the worker, and deleted by `cleanupUploadedFile()` after the job reaches a terminal state, including the duplicate and failure branches. If the worker never processes the job, the row persists indefinitely. There is no sweep for stale uploads.

Because there is no foreign key, deleting a user does not remove their pending upload blobs. The tenant cascade leaves this table untouched.

`mime_type` is `NOT NULL` here but nullable on `processing_jobs`. The upload route always supplies it, so the asymmetry does not surface, but a job inserted by any other path could carry a null MIME type that has no counterpart in this table.

## 4. Memory core

### 4.1 buckets

```sql
bucket_id     UUID PRIMARY KEY DEFAULT gen_random_uuid()
canonical     VARCHAR(500) NOT NULL
normalized    VARCHAR(500) NOT NULL
strength      DOUBLE PRECISION NOT NULL DEFAULT 0.5
importance    INT NOT NULL DEFAULT 5
concept_type  VARCHAR(50) NOT NULL DEFAULT 'fact'
last_accessed TIMESTAMPTZ NOT NULL DEFAULT now()
access_count  INT NOT NULL DEFAULT 1
decay_rate    DOUBLE PRECISION NOT NULL DEFAULT 0.15
created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
user_id       UUID REFERENCES users ON DELETE CASCADE
document_id   UUID REFERENCES documents ON DELETE SET NULL
```

No `CHECK` constraints exist on this table. `strength` is not bounded to `[0,1]`, `importance` is not bounded to `[1,10]`, `concept_type` is not restricted to the seven-value enum, and `decay_rate` is not range-checked. Every bound is enforced in application code: `clampUnit()`, `clampImportance()`, `normalizeConceptType()`, `getDecayRate()`. A direct SQL write can violate all four invariants silently.

The initial strength is **0.5**, not 1.0. `createBucket()` uses `params.strength ?? 0.5` and the bulk path hardcodes `0.5` in the VALUES list. `access_count` starts at 1, counting creation as the first access.

`decay_rate` is assigned once at creation from importance: 0.10 for importance 8 and above, 0.15 for 5 through 7, 0.20 below 5. It is **never recomputed**. The merge path raises importance with `GREATEST(importance, $1)` but does not touch `decay_rate`. A bucket created at importance 5 that later merges up to importance 9 continues decaying at 0.15 rather than 0.10. The stored rate and the stored importance can disagree permanently.

Eleven secondary indexes exist on this table:

| Index | Definition | Serves |
|---|---|---|
| `idx_buckets_user_normalized` | UNIQUE `(user_id, normalized)` WHERE `user_id IS NOT NULL` | tenant dedup guarantee |
| `idx_buckets_null_normalized` | UNIQUE `(normalized)` WHERE `user_id IS NULL` | unowned dedup guarantee |
| `idx_buckets_strength` | `(strength DESC)` | strength-ordered listings |
| `idx_buckets_concept_type` | `(concept_type)` | type filter |
| `idx_buckets_last_accessed` | `(last_accessed DESC)` | recency listings |
| `idx_buckets_importance` | `(importance DESC)` | importance ordering |
| `idx_buckets_user_id` | `(user_id)` partial | tenant scan |
| `idx_buckets_document_id` | `(document_id)` partial | document-to-memory lookup |
| `idx_buckets_user_document` | `(user_id, document_id)` partial | scoped document lookup |
| `idx_buckets_normalized_lookup` | `(normalized) INCLUDE (bucket_id, user_id)` | covering dedup probe |
| `idx_buckets_user_normalized_lookup` | `(user_id, normalized) INCLUDE (bucket_id)` partial | covering tenant dedup probe |

The two `INCLUDE` indexes are covering indexes added specifically for the bulk write path. They allow the dedup probe to be satisfied from the index alone without a heap fetch, which matters when a single ingestion batch probes dozens of keys.

`countByCategory()` uses hardcoded SQL thresholds that do not match `categorize()` in `memory/decay.ts`:

```
strong:    strength >= 0.7
fading:    strength >= 0.1 AND strength < 0.7
critical:  strength >= 0.01 AND strength < 0.4
forgotten: strength < 0.1
```

The fading and critical ranges overlap on `[0.1, 0.4)`, so buckets in that band are counted twice. The authoritative categorization is strong at 0.7 and above, fading at 0.4 and above, critical at 0.1 and above, forgotten below 0.1. The SQL counts and the in-memory categorization report different distributions for the same data.

`getTopUserMemories()` resolves the current definition through a correlated subquery rather than a join:

```sql
SELECT b.bucket_id, b.canonical, b.concept_type, b.importance, b.strength, b.document_id,
  (SELECT bi.definition FROM bucket_items bi
   WHERE bi.bucket_id = b.bucket_id AND bi.definition IS NOT NULL
   ORDER BY bi.timestamp DESC LIMIT 1) AS definition
FROM buckets b
WHERE b.user_id = $1::uuid AND b.strength >= $2
ORDER BY b.strength DESC, b.importance DESC, b.last_accessed DESC LIMIT $3
```

The default strength floor is `config.memory.forgottenThreshold` (0.1), which is the only place in the storage layer where forgotten memories are actively excluded from a read. The limit is clamped to 1 through 200 with a default of 40.

### 4.2 bucket_items

```sql
item_id    UUID PRIMARY KEY DEFAULT gen_random_uuid()
bucket_id  UUID NOT NULL REFERENCES buckets ON DELETE CASCADE
label      VARCHAR(500) NOT NULL
definition TEXT
source     TEXT
timestamp  TIMESTAMPTZ NOT NULL DEFAULT now()
```

Single index: `idx_bucket_items_bucket_id`.

This is an append-only evidence log. Rows are inserted on every create and every merge, and are never updated. Deletion occurs only through cascade from `buckets`, or explicitly in `seed-graph.ts`, which clears items for a bucket before reseeding it.

`definition` is nullable. The current definition of a memory is not stored on `buckets` at all; it is resolved at read time as the most recent non-null item definition, via `getDefinition()` and the correlated subquery above. This makes the definition a derived value over an append-only log rather than a mutable field.

`source` is free text: a filename for document ingestion, `seed:graph` for the graph seeder, `api:<sessionId>` for the Lambda ingest path. There is no foreign key to `documents`, so source attribution survives document deletion as a string.

Both `getDefinition()` and `getItemsByBucketId()` sort by `timestamp` after fetching by `bucket_id`. The single-column index does not provide that ordering. A composite `(bucket_id, timestamp DESC)` index would eliminate the sort on the hottest read in the memory model. It does not exist.

## 5. Deduplication key mechanics

### 5.1 The authoritative normalizer

`backend/src/storage/bucket-store.ts#normalizeKey` is the only normalizer whose output is persisted by the live write path.

```ts
const MODIFIER_SUFFIXES = [
  " system", " module", " approach", " method", " technique", " tool",
  " framework", " library", " platform", " service", " component", " feature",
];

export function normalizeKey(label: string): string {
  let key = label.toLowerCase().trim();
  for (const suffix of MODIFIER_SUFFIXES) {
    if (key.endsWith(suffix)) key = key.slice(0, -suffix.length);
  }
  key = key.replace(/[^a-z0-9\s]/g, "");
  const words = key.split(/\s+/).filter(w => w.length > 0).sort();
  return words.join("_");
}
```

The transformation is five ordered stages: lowercase and trim; strip trailing modifier suffixes; delete every character outside `[a-z0-9\s]`; split on whitespace and drop empties; sort lexicographically and join with underscore.

Suffix stripping iterates the array once in fixed order, testing against the progressively shortened key. Chained suffixes strip only when they appear in array order. `"Conditional Memory Service System"` reduces to `"conditional_memory"` because `" system"` is index 0 and `" service"` is index 9. The reverse ordering, `"Conditional Memory System Service"`, strips `" service"` at index 9 but has already passed `" system"` at index 0, leaving `"conditional_memory_system"` and therefore a different key.

### 5.2 Collision semantics

The key is deliberately lossy in four dimensions.

**Word order.** Sorting makes `"Memory Decay Engine"` and `"Engine Decay Memory"` produce the identical key `decay_engine_memory`. Anagram labels merge.

**Modifier suffix.** `"Conditional Memory Module"` and `"Conditional Memory"` both produce `conditional_memory`. This is the intended merge of near-duplicate concept names.

**Case and punctuation.** `"FAISS ANN Search"` and `"faiss ann search"` collide. Punctuation is deleted rather than replaced with a space, which produces a non-obvious asymmetry: `"Mixture-of-Experts"` becomes the single token `mixtureofexperts`, while `"Mixture of Experts"` becomes `experts_mixture_of`. Hyphenated and spaced forms of the same phrase **do not collide**.

**Non-ASCII.** The character class deletes accented Latin characters, Cyrillic, CJK, and every other non-ASCII codepoint rather than transliterating them. `"Café"` reduces to `caf`. A purely non-Latin label reduces to the empty string. `findByNormalized()` short-circuits on an empty key and returns null, but `createBucket()` will still insert a row with `normalized = ''`. The second such label for the same user violates the partial unique index. Non-Latin memory labels are not safely supported.

### 5.3 Four normalizers, two persisted formats

Four distinct normalization functions exist. Only one governs live persisted keys.

| Location | Suffix strip | Sort | Join | Persisted |
|---|---|---|---|---|
| `storage/bucket-store.ts#normalizeKey` | yes | yes | `_` | yes, live writes |
| `ingestion/extractor.ts#normalizeLabel` | no | no | space | no, in-batch dedup only |
| `ingestion/relationship-mapper.ts#normalizeForComparison` | no | no | space | no, in-batch matching only |
| `scripts/seed-graph.ts#normalizeKey` | no | yes | space | yes, seeder writes |
| `infrastructure/functions/ingest/handler.ts#normalizeKey` | no | yes | `_` | yes, Lambda path only |

The extractor and mapper normalizers are internally consistent: they compare model-emitted labels against other model-emitted labels within a single batch, never against stored keys. Their space-joined format is harmless in that scope.

The seeder is not harmless. `seed-graph.ts` writes `normalized` values joined with spaces, while every live write joins with underscores. For the concept `"Two-Tower Recommendation Model"` the seeder stores `model recommendation tower two` while the live path would store `model_recommendation_tower_two`. These are different keys under the same unique index, so a seeded concept and an ingested concept with the same name **coexist as two buckets**.

Edge resolution survives this because `RelationshipStore.resolveBucketIdByCanonical()` matches on `canonical = $1 OR normalized = $2`. The canonical string is stored verbatim by both paths, so exact canonical equality rescues the seeded rows even though their normalized keys diverge. Any lookup that relies on `normalized` alone will miss them.

### 5.4 Write paths and race handling

`getOrCreateBucket()` is the single-entry path:

1. Compute `normalizeKey(label)`.
2. Resolve the tenant: use the explicit `userId` if it passes UUID validation, otherwise look up `documents.user_id` for the supplied `documentId`, memoized in a 10,000-entry map that is cleared wholesale on overflow.
3. `findByNormalized(normalized, userId)` probes either the tenant-scoped or the null-scoped branch. It never crosses scopes.
4. On hit, `mergeIntoBucket()`.
5. On miss, `createBucket()` inside a transaction that inserts the bucket and its first item.
6. On a unique violation from step 5, re-probe and merge. The catch tests `/duplicate|unique|idx_buckets_user_normalized|idx_buckets_null_normalized/i`.

The unique index is the concurrency guarantee; the pre-probe is an optimization. This is why the database layer's retry classifier explicitly excludes unique violations: `NON_RETRYABLE_PATTERNS` contains `/duplicate key/`, `/unique/`, and `/constraint/`, so `withRetry()` does not retry them. The store layer handles them semantically instead.

`mergeIntoBucket()` executes a two-statement transaction:

```sql
INSERT INTO bucket_items (bucket_id, label, definition, source) VALUES ($1,$2,$3,$4);

UPDATE buckets SET
  importance = GREATEST(importance, $1),
  strength = LEAST(1.0, strength * $2 + 1.0 * $3),
  last_accessed = now(),
  access_count = access_count + 1
WHERE bucket_id = $4::uuid AND user_id = $5::uuid;
```

Weights are `config.decay.retainWeight` (0.7) and `accessBoostWeight` (0.3). The merge does **not** update `canonical`, `concept_type`, or `decay_rate`. The first-written canonical label wins permanently. The "best definition wins" behavior is implemented at read time by selecting the newest item, not at write time by updating the bucket.

`bulkUpsertBuckets()` is the batch path, executed in one transaction:

1. Normalize every entry and resolve missing tenants with a single `WHERE document_id = ANY($1::uuid[])` query.
2. Pre-select existing buckets with `normalized = ANY($1::text[]) AND (user_id = ANY($2::uuid[]) OR user_id IS NULL)`.
3. Build a map keyed by `${user_id ?? "null"}|${normalized}`.
4. Multi-row `INSERT` for new buckets with `RETURNING bucket_id, normalized, user_id`.
5. Multi-row `INSERT` into `bucket_items` for **every** entry, new and merged alike.
6. A single `UPDATE ... FROM (VALUES ...)` applying `GREATEST` on importance and the strength refresh to all merged rows.
7. On any duplicate or unique error, fall back to `bulkUpsertFallback()`, which loops `getOrCreateBucket()` per entry.

The map key includes the tenant, so a null-scoped row returned by the pre-select is keyed `null|<norm>` and will not satisfy a lookup for `<userId>|<norm>`. A user-scoped entry therefore creates its own bucket even when an unowned bucket with the same key exists. This is correct tenancy behavior emerging from the key construction rather than from an explicit branch.

If a single batch contains two entries with the same normalized key and tenant, the `VALUES` list in step 6 contains two rows for the same `bucket_id`. PostgreSQL applies one of them nondeterministically, so `access_count` increments once rather than twice for that batch.

### 5.5 Update builders

`BucketStore` uses a private `buildUpdateSet()` that emits correct `$n` placeholders for all five updatable columns. The exported `models/bucket.model.ts#buildBucketUpdateSet()` contains a defect on the canonical branch:

```ts
fields.push(`canonical = $$$${idx++}`);
```

Four dollar signs precede the interpolation, producing `canonical = $$$1` rather than `canonical = $1`. Every other branch in that function uses two dollars and is correct. `BucketStore.updateBucket()` calls its own private builder, so the defective exported helper is not on the live path. It is a latent defect that will surface for any caller that imports it.

## 6. Vector layer

### 6.1 embeddings

```sql
embedding_id UUID PRIMARY KEY DEFAULT gen_random_uuid()
bucket_id    UUID NOT NULL REFERENCES buckets ON DELETE CASCADE
vector       VECTOR(1024) NOT NULL
created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
```

Two indexes: `idx_embeddings_bucket_id` UNIQUE on `(bucket_id)`, and `idx_embeddings_vector`, created by

```sql
CREATE VECTOR INDEX IF NOT EXISTS idx_embeddings_vector ON embeddings (vector);
```

The unique constraint on `bucket_id` enforces exactly one vector per memory and is the conflict target for every upsert. The vector index is declared without an explicit operator class, metric, or build parameter list, so it takes CockroachDB defaults. Queries use the `<=>` cosine distance operator, and similarity is computed as `1 - (vector <=> $1::vector)`.

The dimension is fixed at 1024 in the column type. `config.embedding.dimension` defaults to 1024 and `EmbeddingStore.validateVector()` compares against it. `EmbeddingGenerator.resolveDimension()` prefers a dynamic `client.getEmbeddingDimension()` when the provider exposes one. If a provider returns a different width, validation fails before the insert; if validation were bypassed, the column type would reject it. The dimension is not configurable without a schema change.

Two configuration artifacts contradict the live schema. `infrastructure/template.yaml` sets `EmbeddingDimension` default 1536. `infrastructure/mcp/cockroachdb-mcp-config.json` declares `dimension: 1536`, `indexType: "ivfflat"`, `lists: 100`, `probes: 10`. Neither matches the deployed table. The ivfflat parameters describe pgvector, not CockroachDB's vector index. These are alternate-stack artifacts, not descriptions of the live vector layer.

### 6.2 Serialization and upsert

Vectors are serialized as `[${vector.join(",")}]` and cast with `::vector`. Reads cast back with `vector::text` and parse by stripping brackets and splitting on commas. Validation rejects non-arrays, wrong length, any non-finite element, and all-zero vectors.

```sql
INSERT INTO embeddings (bucket_id, vector) VALUES ($1::uuid, $2::vector)
ON CONFLICT (bucket_id) DO UPDATE SET vector = EXCLUDED.vector, created_at = now()
```

`created_at` is overwritten on every upsert. It records the last vector write, not the row's creation time.

`batchStoreEmbeddings()` deduplicates entries into a map keyed by bucket id (last write wins), validates each and silently skips invalid ones, then issues a multi-row `VALUES` upsert. On failure it falls back to per-row `storeEmbedding()` with a swallowing catch, and returns `valid.length` regardless of how many individual writes succeeded. The return value is an attempt count, not a success count.

### 6.3 Search SQL shapes

Three distinct query shapes are generated.

**Unfiltered top-k.** `searchSimilar()` clamps the limit to 1 through 200 (default 20) and emits:

```sql
SELECT e.bucket_id, 1 - (e.vector <=> $1::vector) AS similarity
FROM embeddings e
ORDER BY e.vector <=> $1::vector
LIMIT $2
```

This is the shape the vector index serves directly.

**Scoped top-k.** When a user or document filter is present, `buildSearchSql()` adds `JOIN buckets b ON b.bucket_id = e.bucket_id` and a `WHERE` on `b.user_id` or `b.document_id`. The index is on `embeddings` alone and carries no tenant predicate, so the join and filter are applied around the ordered scan rather than inside the index descent. Tenant scoping and pure ANN traversal are in tension here.

**Threshold post-filter.** `searchSimilarAboveThreshold()` wraps the ordered top-k in a subquery:

```sql
SELECT bucket_id, similarity FROM (
  SELECT e.bucket_id, 1 - (e.vector <=> $1::vector) AS similarity
  FROM embeddings e [JOIN ...] [WHERE ...]
  ORDER BY e.vector <=> $1::vector LIMIT $n
) AS s
WHERE s.similarity >= $t
ORDER BY s.similarity DESC
```

The threshold is applied **after** the limit. The query retrieves k nearest neighbors and then discards those below the threshold, so it can return far fewer than k rows even when more qualifying vectors exist beyond the cutoff. It is a top-k filter, not a threshold search.

`searchSimilarForCorrelation()` uses the same post-filter shape with additional inner predicates: `b.user_id = $2::uuid`, `b.bucket_id <> ALL($3::uuid[])` for exclusion, and an optional document exclusion. Its limit is clamped to 1 through 100 (default 20) and its threshold defaults to `config.correlation.minSimilarity` (0.7). Unlike the other search methods it returns an empty array on error rather than throwing.

### 6.4 Reconciliation

`getOrphanedEmbeddings()` left-joins `embeddings` to `buckets` and selects rows where the bucket is missing. `getMissingEmbeddings()` performs the inverse join. `reconcileIndex()` deletes orphans one at a time and reports the count of buckets lacking a vector; it does not backfill them. Because the foreign key already cascades, orphans can only arise from a partial write or a manual intervention.

`initializeVectorIndex()` is implemented twice, identically, in `database.ts` and `embedding-store.ts`. Both swallow failure with a warning that search may degrade to brute force.

## 7. Relationship dual representation

### 7.1 Schema

```sql
relationship_id  UUID PRIMARY KEY DEFAULT gen_random_uuid()
source_bucket    VARCHAR(500) NOT NULL
target_bucket    VARCHAR(500) NOT NULL
relation_type    VARCHAR(50) NOT NULL
confidence       DOUBLE PRECISION NOT NULL DEFAULT 0.5
source_text      TEXT
created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
CONSTRAINT uq_relationship UNIQUE (source_bucket, target_bucket, relation_type)

-- added by ALTER
user_id          UUID REFERENCES users ON DELETE CASCADE
source_bucket_id UUID REFERENCES buckets ON DELETE CASCADE
target_bucket_id UUID REFERENCES buckets ON DELETE CASCADE
metadata         JSONB
```

Eight secondary indexes plus the constraint index:

| Index | Columns | Predicate |
|---|---|---|
| `uq_relationship` | `(source_bucket, target_bucket, relation_type)` | UNIQUE, none |
| `idx_relationships_source` | `(source_bucket)` | none |
| `idx_relationships_target` | `(target_bucket)` | none |
| `idx_relationships_type` | `(relation_type)` | none |
| `idx_relationships_confidence` | `(confidence DESC)` | none |
| `idx_relationships_user_id` | `(user_id)` | `user_id IS NOT NULL` |
| `idx_relationships_source_bucket_id` | `(source_bucket_id)` | non-null |
| `idx_relationships_target_bucket_id` | `(target_bucket_id)` | non-null |
| `idx_relationships_source_target_type` | `(source_bucket_id, target_bucket_id, relation_type)` | both non-null |

There is no self-loop `CHECK`, unlike `document_links`. Self-edges are prevented in application code by comparing `normalizeKey(source) === normalizeKey(target)` and returning an empty id. There is no `CHECK` on confidence; `validateConfidence()` clamps to `[0,1]` and maps NaN to 0.5. `relation_type` is not constrained; `normalizeRelationType()` maps any value outside the six-member set to `related_to`.

### 7.2 The dual representation and its consequence

The table carries two parallel endpoint encodings. The legacy encoding stores canonical label strings in `source_bucket` and `target_bucket`. The modern encoding stores foreign-keyed UUIDs in `source_bucket_id` and `target_bucket_id`, both nullable.

The unique constraint remained on the **string triple** through the migration. It was never moved to the UUID triple. This has a specific and important consequence: two different users who each create an edge between concepts with the same canonical label pair and the same relation type collide on `uq_relationship`. The upsert path then executes

```sql
user_id = COALESCE(relationships.user_id, EXCLUDED.user_id)
```

which preserves the first writer's tenant. The second user's edge is absorbed into the first user's row. Cross-tenant edge collision is structurally possible whenever canonical labels coincide. The partial composite index on the UUID triple accelerates lookups but does not enforce uniqueness.

Confidence is monotonic. Every conflict path applies `GREATEST(relationships.confidence, EXCLUDED.confidence)`. Edge confidence never decays, in contrast to bucket strength which decays continuously. The graph strengthens over time and never weakens except through explicit deletion.

### 7.3 Endpoint resolution

`resolveBucketIdByCanonical(canonical, userId, documentId)` tries up to four scopes in order, each with `ORDER BY strength DESC, last_accessed DESC LIMIT 1`:

1. Document-scoped, matching `canonical = $1 OR normalized = $2`.
2. Tenant-scoped, same dual predicate.
3. Null-tenant scoped.
4. Unscoped, only when no user id was supplied.

The `OR normalized = $2` branch is what allows seeded rows with divergent normalized formats to resolve via canonical equality. The strength-first ordering means the strongest surviving bucket wins when a label is ambiguous.

`createRelationship()` then resolves the tenant from the source endpoint, falling back to the target endpoint, and resolves canonical strings from ids when labels were not supplied. If either canonical is empty, or if both normalize to the same key, it returns an empty string without writing.

### 7.4 Upsert paths

When both UUIDs resolve, the method first probes for an existing row by UUID triple with `(user_id = $4::uuid OR user_id IS NULL)`. On hit it issues a targeted update:

```sql
UPDATE relationships SET
  confidence = GREATEST(confidence, $1),
  source_bucket = $2,
  target_bucket = $3,
  user_id = COALESCE(user_id, $4::uuid),
  source_text = COALESCE($5, source_text),
  metadata = COALESCE(metadata,'{}'::jsonb) || COALESCE($6::jsonb,'{}'::jsonb)
WHERE relationship_id = $7
```

On miss it inserts with `ON CONFLICT (source_bucket, target_bucket, relation_type) DO UPDATE`, applying `GREATEST` on confidence, `COALESCE` on both UUID endpoints and the tenant, `COALESCE(EXCLUDED.source_text, relationships.source_text)` for evidence, and the same JSONB concatenation for metadata.

The `||` operator performs a shallow top-level merge. Incoming keys overwrite existing keys; nested objects are replaced wholesale, not deep-merged.

When UUIDs do not resolve, a string-only insert uses the same conflict clause without the endpoint columns. Legacy rows therefore remain writable and are upgraded in place whenever a later call resolves their endpoints.

### 7.5 Metadata shape

`sanitizeMetadata()` whitelists exactly six fields and always stamps `updatedAt`:

```
method            'exact' | 'vector' | 'extraction' | 'ai' | 'legacy'
similarity        number, clamped to [0,1]
sourceDocumentId  string
targetDocumentId  string
evidence          string, truncated to 1000 characters
updatedAt         ISO 8601 timestamp
```

The document id fields are the sole link between an edge and the documents its endpoints came from. They are stored inside JSONB, not as columns, and are queried with `metadata->>'sourceDocumentId'`. There is no GIN or expression index on `metadata`. Every correlation query that filters on these fields scans the tenant's relationships.

### 7.6 Bulk and vector sync

`syncFromConcepts()` resolves each edge's endpoints, deduplicates on `${userId}:${srcId}:${tgtId}:${type}`, defaults confidence to 0.65, stamps `method: "extraction"`, and issues one multi-row insert with the standard conflict clause. It returns the count of prepared edges, not the count of rows actually written, and returns 0 on any transaction error.

`syncVectorConnections()` requires a valid tenant, deduplicates on the **sorted** id pair (treating the edge as undirected for dedup purposes), stamps `method: "vector"` with the similarity value, defaults evidence to `"${source} -> ${target}"`, and delegates each edge to `createRelationship()`. Per-edge failures are swallowed.

### 7.7 Dual-read traversal

`expandFromBucketIds()` executes two queries and merges them.

Phase one reads by UUID:

```sql
WHERE (source_bucket_id = ANY($1::uuid[]) OR target_bucket_id = ANY($1::uuid[]))
  AND source_bucket_id IS NOT NULL AND target_bucket_id IS NOT NULL
  AND (user_id = $2::uuid OR user_id IS NULL)
ORDER BY confidence DESC LIMIT $3
```

Phase two reads legacy rows by canonical join, selecting only rows where at least one UUID endpoint is null:

```sql
FROM relationships r
JOIN buckets b1 ON b1.canonical = r.source_bucket
JOIN buckets b2 ON b2.canonical = r.target_bucket
WHERE (r.source_bucket = ANY($1::text[]) OR r.target_bucket = ANY($1::text[]))
  AND (r.source_bucket_id IS NULL OR r.target_bucket_id IS NULL)
```

Results are deduplicated on the id triple and sliced to the requested limit. Both phases fetch `limit * 2` to leave headroom for deduplication. This two-phase read is what makes partially migrated graphs fully traversable.

`getRelationshipsFrom()` and `getRelationshipsTo()` use the same pattern sequentially rather than in parallel: try the UUID join first, and if it returns zero rows, fall back to the canonical join. The fallback triggers on emptiness, not on error, so a bucket whose edges are entirely legacy still resolves.

`getMultiHop()` performs breadth-first expansion over `expandFromBucketIds()` with a default of two hops and a per-hop limit of 100, tracking a visited set. It synthesizes `relationshipId` as `${source}:${target}:${type}` rather than returning the stored UUID. These synthetic identifiers propagate into API responses and are not resolvable by `deleteRelationship()`.

### 7.8 Co-access strengthening

`strengthenCoAccess(bucketIds)` runs two nested loops over all unordered pairs. The first pass updates by UUID pair in both orientations:

```sql
UPDATE relationships SET confidence = LEAST(1.0, confidence + 0.05)
WHERE (source_bucket_id = $1 AND target_bucket_id = $2)
   OR (source_bucket_id = $2 AND target_bucket_id = $1)
```

The second pass resolves canonical labels and repeats the update by canonical pair. A fully populated row matches both passes and receives **+0.10** rather than +0.05. The cost is O(n²) statements per pass, with no batching.

### 7.9 Orphan cleanup and deletion

`cleanupOrphaned()` issues one delete covering four conditions: a populated UUID endpoint absent from `buckets`, or a null UUID endpoint whose canonical string is absent from `buckets`. Both `bucket_id` and `canonical` are `NOT NULL`, so the `NOT IN` subqueries cannot produce null-poisoning.

`deleteByBucket()` resolves the canonical label first and deletes on `source_bucket_id = $1 OR target_bucket_id = $1 OR source_bucket = $2 OR target_bucket = $2`. If the bucket row is already gone, it deletes on the UUID predicates alone, leaving any canonical-only edges for the orphan sweep.

## 8. Document correlation layer

### 8.1 document_links

```sql
user_id             UUID NOT NULL
source_document_id  UUID NOT NULL
target_document_id  UUID NOT NULL
correlation_score   DOUBLE PRECISION NOT NULL DEFAULT 0
shared_bucket_count INT NOT NULL DEFAULT 0
edge_count          INT NOT NULL DEFAULT 0
avg_confidence      DOUBLE PRECISION NOT NULL DEFAULT 0
updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
PRIMARY KEY (user_id, source_document_id, target_document_id)
```

Three foreign keys, all `ON DELETE CASCADE`: tenant, source document, target document. Three `CHECK` constraints: no self-link, `correlation_score` within `[0,1]`, `avg_confidence` within `[0,1]`. This is the only table in the schema with `CHECK` constraints.

Indexes beyond the primary key: `idx_document_links_user_source (user_id, source_document_id, correlation_score DESC)`, `idx_document_links_user_target (user_id, target_document_id, correlation_score DESC)`, `idx_document_links_updated_at (updated_at DESC)`. The two composite indexes carry the score in descending position so the related-document ranking is index-ordered in both orientations.

Storage is directed; reads are undirected. `getRelatedDocuments()` normalizes orientation with a `CASE` expression and aggregates with `MAX` across both directions:

```sql
WITH links AS (
  SELECT CASE WHEN source_document_id = $2::uuid THEN target_document_id
              ELSE source_document_id END AS other_document_id,
         correlation_score, shared_bucket_count, edge_count, avg_confidence
  FROM document_links
  WHERE user_id = $1::uuid AND (source_document_id = $2::uuid OR target_document_id = $2::uuid)
)
SELECT links.other_document_id::text, d.filename,
       MAX(correlation_score), MAX(shared_bucket_count), MAX(edge_count), MAX(avg_confidence)
FROM links JOIN documents d ON d.document_id = links.other_document_id
WHERE d.user_id = $1::uuid AND links.other_document_id <> $2::uuid
GROUP BY links.other_document_id, d.filename
ORDER BY correlation DESC, edges DESC LIMIT $3
```

A pair may hold two rows with different scores. Reads take the maximum rather than merging, so the two directions are not reconciled at write time.

### 8.2 Two write semantics

`saveDocumentLinks()` performs an absolute upsert: every supplied field overwrites the stored value. `aggregateDocumentLinks()` performs a merge: `edgeCount` is additive, `avgConfidence` is an edge-weighted mean of the existing and incoming values, `correlationScore` and `sharedBucketCount` take the maximum. Callers must choose the correct semantics; nothing in the schema distinguishes them.

When no explicit links are supplied, `aggregateDocumentLinks()` derives them from relationship metadata, grouping edges by the opposite document id and computing:

```
correlationScore = 0.45 * avgConfidence
                 + 0.35 * min(1, edgeCount / 5)
                 + 0.20 * min(1, edgeCount / 10)
```

`getConnectionStats()` computes a separate per-document score:

```
connectionScore = 0.45 * min(1, exactMerges / 2)
                + 0.30 * min(1, semantic / 5)
                + 0.15 * min(1, crossDocument / 5)
                + 0.10 * avgConfidence
```

with a floor of 0.35 whenever at least one exact merge occurred. Semantic edges are those with `metadata.method` in `('vector','ai')`. The strong-edge threshold is hardcoded at 0.75 in this query, while `config.correlation.strongSimilarity` is 0.8. The two disagree.

`normalizeDocumentLink()` rejects any link where both `edgeCount` and `sharedBucketCount` are zero, and any self-link, before either write path runs.

## 9. Advisory layer

### 9.1 reminders

```sql
reminder_id  UUID PRIMARY KEY DEFAULT gen_random_uuid()
user_id      UUID NOT NULL REFERENCES users ON DELETE CASCADE
message      TEXT NOT NULL
memories     JSONB
dismissed    BOOLEAN NOT NULL DEFAULT false
action_taken VARCHAR(50)
created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
```

Indexes: `idx_reminders_user_id`, `idx_reminders_dismissed`, `idx_reminders_created_at (created_at DESC)`.

`memories` is a JSONB snapshot of `ReminderMemory[]`, each element carrying `bucketId`, `canonical`, `strength`, `importance`, `daysSinceAccess`. There is no foreign key to `buckets`. The snapshot is intentionally denormalized: a reminder remains readable after its referenced memories are deleted, at the cost of referential integrity. Serialization and deserialization are handled by `serializeReminderMemories()` and `deserializeReminderMemories()`, the latter filtering to elements with string `bucketId` and `canonical`.

`action_taken` is unconstrained at the column level. The permitted values `keep_active | archive | boost` are validated in `takeAction()`, which also sets `dismissed = true` in the same statement.

Rate limiting reads the newest active reminder and reuses it when it is younger than `REMINDER_CHECK_INTERVAL_HOURS` (24). The query filters on `user_id` and `dismissed` and sorts by `created_at DESC`; no composite index covers all three, so the sort is not index-ordered.

### 9.2 contradictions

```sql
contradiction_id     UUID PRIMARY KEY DEFAULT gen_random_uuid()
user_id              UUID NOT NULL REFERENCES users ON DELETE CASCADE
existing_bucket_id   UUID NOT NULL REFERENCES buckets ON DELETE CASCADE
new_information      TEXT NOT NULL
conflict_description TEXT NOT NULL
resolved             BOOLEAN NOT NULL DEFAULT false
created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
```

Indexes: `idx_contradictions_user_id`, `idx_contradictions_resolved`.

This is the only advisory table with a real foreign key into `buckets`, so contradictions disappear when their subject memory is deleted.

Detection compares canonical labels with `toLowerCase().trim()` equality, not with `normalizeKey()`. Two memories that would merge under the dedup key, such as `"Conditional Memory Module"` and `"Conditional Memory"`, are not compared for contradiction because their canonical strings differ. The conflict test itself is a substring scan over eleven negation pairs (`is`/`is not`, `can`/`cannot`, `always`/`never`, `increases`/`decreases`, and so on). It is lexical, not semantic.

## 10. Job queue

```sql
job_id       UUID PRIMARY KEY               -- no default
user_id      UUID NOT NULL REFERENCES users ON DELETE CASCADE
file_id      UUID REFERENCES documents ON DELETE SET NULL
filename     VARCHAR(500) NOT NULL
file_type    VARCHAR(50) NOT NULL
format       VARCHAR(50) NOT NULL
mime_type    VARCHAR(255)
size_bytes   BIGINT NOT NULL DEFAULT 0
s3_key       VARCHAR(1000)
status       VARCHAR(50) NOT NULL DEFAULT 'queued'
stage        VARCHAR(50) NOT NULL DEFAULT 'uploaded'
progress     INT NOT NULL DEFAULT 0
message      TEXT
result       JSONB
error        TEXT
started_at   TIMESTAMPTZ NOT NULL DEFAULT now()
completed_at TIMESTAMPTZ
```

Indexes: `idx_processing_jobs_user_status (user_id, status)` and `idx_processing_jobs_started_at (started_at DESC)`.

Neither `status` nor `stage` carries a `CHECK`. The declared enums live in `types/ingestion.types.ts`. `ProcessingJobStatus` includes `duplicate`, but no write path ever assigns that value to the column; the duplicate outcome is recorded as `status = 'complete'` with `result.status = 'duplicate'`. The enum member is unreachable in storage.

The claim statement is the concurrency core:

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

`started_at` defaults to `now()` at insert and is overwritten at claim, so the ascending ordering is enqueue order for unclaimed rows. `FOR UPDATE SKIP LOCKED` allows concurrent workers without a broker.

The claim predicate is `WHERE status = 'queued' ORDER BY started_at ASC`. Neither existing index serves it: one leads with `user_id`, the other sorts `started_at` descending across all statuses. A partial index on `(started_at ASC) WHERE status = 'queued'` would make the claim a single index descent. It is absent.

`result` JSONB holds the full ingestion payload including `connections`, `relatedDocuments`, `topConnectedMemories`, and `extraction`. The worker normalizes every field before writing: UUID regex validation, unit clamping, non-negative integer coercion. The queue treats pipeline output as an untrusted boundary. No index exists on `result`.

## 11. Integrity gaps and drift

The following are properties of the current schema and code, stated precisely.

**Constraint coverage.** Only `document_links` has `CHECK` constraints. `buckets` has no bounds on strength, importance, concept type, or decay rate. `relationships` has no confidence bound and no self-loop prohibition. `messages.role`, `processing_jobs.status`, and `processing_jobs.stage` are unconstrained strings. All of these invariants exist only in application code.

**Cross-tenant edge collision.** `uq_relationship` remains on the canonical string triple. Identical label pairs across tenants collide, and the conflict clause preserves the first tenant.

**Normalizer divergence.** The seeder writes space-joined keys; live writes use underscore-joined keys. The same concept can exist twice. Canonical-equality fallback in edge resolution masks the divergence for graph traversal but not for dedup lookups.

**Category count overlap.** `countByCategory()` counts the band `[0.1, 0.4)` as both fading and critical, disagreeing with `categorize()`.

**Decay rate staleness.** Merges raise importance without recomputing `decay_rate`, so the stored rate can permanently mismatch the stored importance.

**Chunk ordering and parent predicate.** `chunk_index` lives in JSONB, so `ORDER BY chunk_id` does not restore document order. `RawStore.getChunksByDocumentId()` filters on `message_id` with a document id parameter and cannot return document chunks.

**Document deletion orphans memory.** `buckets.document_id` uses `SET NULL`, so deleting a document leaves its extracted memories in place with a null source reference.

**Upload table isolation.** `uploaded_files` has no foreign key, no secondary index, and no expiry. Tenant deletion does not reclaim it, and unprocessed uploads persist indefinitely.

**Encryption asymmetry.** The read path recognizes an `enc:v1:` prefix that no live write path produces. The S3 copy is encrypted; the database copy is not. The file key falls back to the JWT signing secret.

**Storage accounting scoping.** `RawStore.getStorageUsageFromDb()` aggregates across all tenants; the documents route aggregates per tenant.

**Threshold post-filtering.** Vector threshold searches apply the cutoff after `LIMIT`, so they can return fewer rows than exist above the threshold.

**Missing indexes.** `(session_id, timestamp DESC)` on `messages`; `(bucket_id, timestamp DESC)` on `bucket_items`; `(started_at ASC) WHERE status = 'queued'` on `processing_jobs`; a trigram or GIN index to support the leading-wildcard `ILIKE` searches on `buckets.canonical` and `bucket_items.label`/`definition`; an expression or GIN index on `relationships.metadata` for the document-id correlation predicates.

**Latent placeholder defect.** `models/bucket.model.ts#buildBucketUpdateSet()` emits `$$$n` for the canonical column. The live store uses its own correct builder, so the defect is unreachable today.

**Unimplemented tiering.** No table, column, or storage module implements cold-tier movement or reactivation. Strength below 0.1 affects categorization and the `getTopUserMemories()` floor only. There is no S3-backed memory archive in the live schema.