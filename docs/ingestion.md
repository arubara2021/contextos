# ContextOS Ingestion Pipeline

## 1. Entry points and live call graph

`IngestionPipeline` exposes six public methods. Only two are invoked anywhere in the reviewed source.

| Method | Call site | Status |
|---|---|---|
| `ingestDocument` | `src/worker.ts#processJob` | live, document path |
| `ingestMessageAsync` | `src/api/chat.routes.ts`, twice per chat turn | live, conversation path |
| `ingestMessage` | called by `ingestMessageAsync` | live, indirect |
| `ingestDocumentFast` | none | present, uninvoked |
| `ingestDocumentAsync` | none | present, uninvoked |

`api/documents.routes.ts` also defines `processDocumentAsync`, a complete in-request ingestion path including S3 upload of an encrypted file copy. The upload handler does not call it. It queues a job and dispatches the worker instead. Every S3 write on the document path therefore sits in uninvoked code.

The live document flow is:

```
POST /api/documents/upload
  multer memory buffer
  sandbox quota check
  storeUploadedFile -> uploaded_files.content_base64
  INSERT processing_jobs (status queued, stage uploaded)
  UPDATE processing_jobs.s3_key = 'dbupload:<fileId>'
  triggerGitHubWorker()            [fire and forget]
  202 Accepted
        |
        v
GitHub Actions worker.yml (*/5 cron or workflow_dispatch)
  worker.ts --single-run
  claim job (FOR UPDATE SKIP LOCKED, stage picked)
  processJob
    stage parsing 10%
    read uploaded_files, base64 decode
    parseDocument(format, buffer, filename)
    sha256 dedupe against documents
    INSERT documents
    stage extracting 40%
    ingestionPipeline.ingestDocument(...)
    UPDATE documents.domain, file_type
    stage complete 100% | failed 100% | duplicate
    cleanupUploadedFile
```

## 2. Upload reception

`POST /api/documents/upload` runs `authMiddleware` then `upload.single("file")`. Multer uses `memoryStorage` with `fileSize: 50 * 1024 * 1024` and `files: 1`. The `fileFilter` accepts a request if either the MIME type appears in a thirteen-entry allowlist or the lowercased extension appears in a sixteen-entry allowlist. The extension list includes `.env` and `.sh`, neither of which has an entry in `FORMAT_MAP`, so both resolve to format `unknown`.

`FORMAT_MAP` produces the `FileFormat` value stored on the job:

```
.pdf -> pdf      .docx -> docx    .doc -> docx
.md  -> md       .json -> json    .csv -> csv
.txt -> txt      .html -> html
.py  -> code     .ts   -> code    .js  -> code
.yaml -> yaml    .yml  -> yaml
anything else -> unknown
```

`.doc` is mapped to `docx`, but the DOCX parser uses `mammoth.extractRawText`, which reads OOXML. Legacy binary `.doc` input is accepted at the boundary and fails or produces empty text at the parser.

Handler order after validation:

1. Reject missing `req.userId` or invalid UUID with 401.
2. Reject absent file or `file.size === 0` with 400.
3. Load the owner. If `isSandbox` and the email is not `SANDBOX_SHARED_EMAIL`, call `tryConsumeSandboxUpload(userId, 3)`. That method is a single conditional `UPDATE users SET upload_count = upload_count + 1 WHERE user_id = $1 AND is_sandbox = true AND upload_count < $2 RETURNING upload_count`. Zero rows returns 429. The shared sandbox is exempt from the cap.
4. `fileType = getFileExtension(originalname)` (retains the leading dot), `format = toFileFormat(fileType)`, `jobId = randomUUID()`.
5. `storeUploadedFile` awaits `ensureUploadFilesTable()`, a module-memoized `CREATE TABLE IF NOT EXISTS uploaded_files` with columns `file_id, user_id, filename, file_type, format, mime_type, size_bytes, content_base64, created_at`. No foreign key, no secondary index, no expiry column. The buffer is stored as `toString("base64")`, inflating a 50 MB upload to roughly 67 MB in one row. The function returns the locator string `dbupload:<fileId>`.
6. `INSERT INTO processing_jobs` with `status 'queued'`, `stage 'uploaded'`, `progress 0`, `started_at now()`. `s3_key` is not in this statement.
7. `updateJob(jobId, { s3Key: fileLocator })` writes the locator in a second statement.
8. `triggerGitHubWorker().catch(() => {})`.
9. Respond 202 with `{ jobId, filename, fileType, format, sizeBytes, status: "processing" }`.

The response reports `status: "processing"` while the persisted row is `queued`. The client sees a state the database has not reached.

Error mapping in the catch: message containing `Unsupported file type` returns 415, `File too large` returns 413, anything else returns 500.

### 2.1 Worker dispatch

`src/tasks/github-dispatch.ts` reads three variables at module load: `GITHUB_DISPATCH_TOKEN` (trimmed), `GITHUB_REPO` (default `arubara2021/contextos`), `GITHUB_WORKFLOW_FILE` (default `worker.yml`). A module-level `lastDispatch` enforces `MIN_INTERVAL_MS = 10_000`. The timestamp is written before the fetch, so a failed dispatch still consumes the window. Absent token returns false immediately. The request is `POST /repos/{repo}/actions/workflows/{workflow}/dispatches` with body `{"ref":"main"}`; success is HTTP 204. Both the token and the debounce are instance-local, so concurrent Vercel instances can each dispatch once per ten seconds, and without a token the only trigger is the five-minute schedule.

## 3. Job claim and state machine

`worker.ts#pickAndProcessOne` claims with one statement:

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

`started_at` defaults to `now()` at insert and is overwritten at claim, so ascending order is enqueue order for unclaimed rows. `SKIP LOCKED` makes concurrent runners safe without a broker.

`processJob` writes stage and progress through `updateJob`, which converts camelCase patch keys to snake_case columns and issues one parameterized UPDATE. The observed progression is:

```
queued/uploaded (0)
  -> processing/picked
  -> processing/parsing (10)
  -> processing/extracting (40)
  -> complete/complete (100)
  -> failed/failed (100)
  -> complete/complete (100) with result.status = 'duplicate'
```

`ProcessingStage` in `types/ingestion.types.ts` declares `uploaded, parsing, classifying, chunking, extracting, embedding, storing, correlating, complete, failed`. The worker never writes `classifying`, `chunking`, `embedding`, `storing`, or `correlating`, and writes `picked`, which is absent from the union. `frontend/src/types.ts` declares a third variant that omits `extracting` and `correlating`. `ProcessingJobStatus` includes `duplicate`, which is never written to the column; the duplicate outcome is `status 'complete'` with `result.status 'duplicate'`.

Byte retrieval is locator-gated. `processJob` reads `s3_key` from the job row, requires the `dbupload:` prefix, and otherwise throws `No uploaded file locator found for job`. It then selects `content_base64` from `uploaded_files` scoped by both `file_id` and `user_id`, and decodes with `Buffer.from(..., "base64")`. There is no S3 read on this path.

After `parseDocument`, trimmed text under 10 characters throws `No extractable text found. This may be a scanned document.` `parsed.parseErrors` is discarded by the worker; only the uninvoked `processDocumentAsync` folds those errors into its failure message.

`cleanupUploadedFile` re-reads `s3_key` and deletes the `uploaded_files` row when the locator is `dbupload:`. It is called on the duplicate, failed, and complete return paths inside `processJob`. If `processJob` throws, the catch in `pickAndProcessOne` marks the job failed but never calls cleanup, so the base64 row persists with no TTL sweep to reclaim it.

## 4. Parsing

`ingestion/parsers/index.ts#parseDocument` dispatches on format:

```
pdf   -> parsePdf(buffer)
docx  -> parseDocx(buffer)
md    -> parseMarkdown(buffer)
txt, json, csv, yaml, html, code -> parseText(buffer, filename, format)
unknown -> tryAllParsers(buffer, filename)
default -> parseText(buffer, filename, format)
```

`tryAllParsers` attempts PDF, DOCX, then Markdown, accepting the first result whose trimmed text exceeds 50 characters, and falls back to `parseText(..., "unknown")`.

Every parser returns `ParsedDocument { format, text, structure, sections, parseErrors }`. **The live pipeline consumes only `text`.** `structure` (a seventeen-field `StructuralFingerprint`) and `sections` are computed by all four parsers and then discarded: the worker reads `parsed.text`, and `ingestDocument` re-derives its own sections in `smart-processor.ts`. Heading detection therefore runs twice with different rules, and only the second run affects extraction.

### 4.1 PDF

`parsePdf` delegates immediately to `tryFallbackPdfParse`. The module also defines `loadPdfjs`, `getStandardFontDataUrl`, `getPdfWorkerSrc`, `processPage`, `buildSingleColumnLines`, `buildMultiColumnLines`, `detectColumns`, `nearestColumn`, `reconstructWithSpacing`, `isHeadingPattern`, and `median`, plus the `PDFJS_CANDIDATES` constant. None are reachable from `parsePdf`. The entire pdfjs layout path, including column detection, header/footer band filtering by page height, font-size heading thresholds, and `## ` heading marker injection, is dead code. `pdfjs-dist` is a declared dependency that this parser never loads.

`tryFallbackPdfParse` resolves `pdf-parse` via `require`, then dynamic import. If neither succeeds it pushes `Neither pdfjs-dist nor pdf-parse available`, a message that names a library the function never attempts. On success it applies `cleanPdfText` from `utils/text-cleaner`, reads `numpages` and `info`, and rejects trimmed text under 10 characters.

`stripBackMatter` scans backward from the midpoint of the line array and truncates at the first line matching `references|bibliography|works cited|literature cited`, `subject index|author index|name index|general index`, a bare `index` only when the position exceeds 70 percent of the document, or `about the (author|editor|publisher)`.

`detectSections` recognizes three forms: lines already prefixed `## ` (never produced on this path), numbered headings matching `^(\d+(?:\.\d+)*)\s+([A-Z][a-zA-Z\s&,;:\-]{2,80})$`, and all-caps lines matching `^[A-Z][A-Z\s]{3,50}$` under 60 characters. Each candidate passes `isStrictHeading`, which rejects brace/paren/angle content, `=;+`, ` v. `, `Ibid` and `p. N`, bare numbers, `page N`, trailing semicolon or comma, and any digit outside a leading numbering prefix. A preamble over 200 characters is prepended as a level-0 section. `mergeSmallSections(found, 100)` folds non-numbered headed sections under 100 words into the previous section. Final filtering drops headings under 3 characters, pure digits, and multi-word headings whose every word is a single character.

`buildFingerprint` computes word and paragraph counts, `hasReferences`, `hasFormulas` (dollar-delimited math, LaTeX commands, a math-symbol character class, and `theorem|lemma|corollary|proof N`), `hasCodeBlocks`, `hasTables` (pipe pattern), `hasImages` (`fig N`), `hasNumberedSections` (at least two `^\d+\.\s+[A-Z]` matches), the heading list, first and last 2000 characters, `citationCount` (deduplicated bracket numbers plus author-year parentheticals), `avgParagraphLength`, and `language` from a four-language stopword score over the first 2000 characters, defaulting to `en`.

### 4.2 DOCX

`parseDocx` dynamically imports `mammoth` and calls `extractRawText({ buffer })`. Warning messages are appended to `parseErrors`. Trimmed text under 10 characters returns an empty result.

`cleanDocxText` normalizes CRLF and CR, converts NBSP to space, strips zero-width characters, folds curly quotes to straight, en dash to `-`, em dash to ` -- `, ellipsis to `...`, then removes page-number lines (`^\d{1,4}$`, `Page N (of M)`, `N / M`) and repeated header/footer lines. The header/footer filter counts trimmed lines of length 3 to 80 and removes every occurrence of any line whose frequency reaches `max(3, floor(lineCount * 0.15))`. A legitimately repeated body line, such as a table row label or a recurring short sentence, is deleted document-wide.

`detectSections` uses the numbered and all-caps forms plus a third heuristic: a 6-to-59-character capitalized line with no trailing `. ; ,`, preceded by a blank line, followed by a longer line, and at most 8 words. Preamble threshold is 200 characters. `extractEmbeddedMetadata` takes the first section heading, or the first line of 5 to 250 characters not starting with a digit. `hasImages` is hardcoded false.

### 4.3 Markdown

`parseMarkdown` decodes UTF-8, strips a leading BOM, normalizes newlines, and rejects trimmed content under 10 characters. `extractSections` matches `^(#{1,6})\s+(.+)$`, strips `[#*_`\[\]]` from the heading, and assigns the body as all lines until the next heading. `extractCodeBlocks` captures fenced blocks with their language tag.

`stripFormatting` removes the YAML frontmatter block, heading markers, fence markers (retaining inner code), inline code backticks, bold, italic, strikethrough, image and link syntax, blockquote markers, list markers (replaced with two spaces), and horizontal rules. **The returned `text` is this stripped version.** Because heading markers are removed before the pipeline sees the content, `smart-processor`'s `looksLikeHeading` cannot recognize markdown structure, and `detectFieldTypeFromContent`'s `^#\s+` test fails. Markdown documents consequently classify as `notes` rather than `documentation` and fall through to paragraph-window sectioning rather than heading sectioning.

`extractFrontmatter` reads `title`, `author`, `date`, and `description` from the frontmatter block, otherwise the first level-1 heading or the first `^# ` heading. `hasNumberedSections` here counts level-1 sections and requires at least three, a different definition from the other parsers.

### 4.4 Text and structured formats

`parseText` decodes with `decodeBuffer`, which handles a UTF-8 BOM, a UTF-16LE BOM, and a UTF-16BE BOM (decoded as LE then byte-swapped per code unit), defaulting to UTF-8. It then dispatches on format.

`normalizeWhitespace` normalizes newlines, converts NBSP, strips zero-width characters, trims trailing whitespace per line, collapses four or more newlines to three, collapses runs of spaces to one, and converts tabs to spaces.

- **plain / txt**: `detectTextSections` uses the numbered, all-caps, and blank-line-preceded Title Case heuristics. When no heading is found it returns one section per blank-line-delimited paragraph with `heading: null`. Preamble threshold is 100 characters. `text` is the full normalized content.
- **json**: `JSON.parse`, then a retry after stripping trailing commas, then a fallback to `parsePlainText` with an error recorded. `extractJsonSections` walks to depth 3; arrays over 10 elements are represented by their first 5 plus a count, arrays of objects by a count plus the first element truncated to 500 characters, primitives by `String(value)`. **The returned `text` is a reconstruction of those section summaries, not the original JSON.** The content hash and all downstream extraction operate on that reconstruction.
- **csv**: `detectDelimiter` compares tab, comma, and semicolon counts on the header line. `parseCsvLine` handles quoted fields and doubled quotes. Sections are a Summary plus one per column holding the first five sample values. **The returned `text` is `Columns: ...`, `Rows: N`, and the first six lines only.** Row data beyond the fifth data row never reaches extraction.
- **yaml**: a line-based key matcher `^(\s*)([\w.-]+)\s*:\s*(.*)` builds sections with level `floor(indent / 2) + 1`; list items and continuation lines append to the current value. `text` is the full normalized content.
- **code**: `detectCodeLanguage` maps roughly fifty extensions. `extractCodeSections` applies per-language declaration patterns, finds block ends by brace depth or indentation (capped at 100 lines past the declaration), and prepends a docstring extracted from a following Python triple-quoted block (up to 20 lines) or a preceding `/**` or `//` line. `text` is the full normalized source; sections are returned separately.
- **html**: `extractHtmlSections` matches `<h1>` through `<h6>` and slices between them. `stripHtml` converts `br`, `</p>`, `</div>`, `</li>`, `</tr>` to newlines and `</td>` to ` | `, removes remaining tags, and decodes six named entities.

## 5. Normalization on the document path

`ingestDocument` calls `this.normalizer.cleanDocumentText(content, fileType)`. The markdown-specific branch inside that method fires only when `fileType === "md" || fileType === "markdown"`. The worker passes `jobRow.file_type`, which is the extension **with the leading dot** (`.md`). The branch therefore never executes on the live path. What remains is line trimming, empty-line removal, newline collapse, and space collapse.

`TextNormalizer.segmentIntoChunks`, `splitLargeParagraph`, `normalizeDocument`, and `estimateTokens` are not used by the document path. They serve `normalizeMessage` only. The `MARKDOWN_PATTERNS` table applies to `cleanText`, which is also message-only.

## 6. Classification

Both classifiers live in `pipeline.ts` and run on the normalized text.

`detectDomainFromContent(cleaned, filename)` lowercases the first 10000 characters and scores ten domain groups (`computer-science`, `medicine`, `business`, `humanities`, `law`, `mathematics`, `physics`, `chemistry`, `biology`, `engineering`) by counting global matches of each group's regular expressions. If the filename contains `paper`, `arxiv`, or `proceedings`, every already-scoring domain receives +2. The highest score wins if it is at least 2; otherwise the result is `general`. The `FieldDomain` union also declares `science`, `technology`, and `other`, none of which this function can return.

`detectFieldTypeFromContent(cleaned, filename)` evaluates in order:

1. Filename ends in a recognized code extension: `code`.
2. `.md` or `.markdown`: `documentation` if `^#\s+` matches, else `notes`.
3. `.txt`: `notes` if `^#\s+` matches, else `other`.
4. `.pdf` or `.docx`:
   - arXiv identifier `\d{4}\.\d{4,5}(v\d+)?` or `arxiv` in the filename, or (`references|bibliography` and a paper-section keyword), or (`abstract` and `references`): `research-paper`.
   - three or more `TEXTBOOK_SIGNALS` matches: `textbook`.
   - three or more `NARRATIVE_SIGNALS` matches in the first 15000 characters, or two narrative plus two `BOOK_SIGNALS`: `book`.
   - two `BOOK_SIGNALS`, or one plus word count over 10000: `book`.
   - `chapter N` or `unit N` present: `textbook` if any textbook signal, else `book`.
   - word count over 20000: `book`.
   - otherwise `report`.
5. Any other extension: `other`.

`ProcessingStrategyName`, `FieldClassification`, `MetadataGateResult`, and `PreparedChunk` exist in the type module. No strategy selection, metadata gate, or chunk preparation runs on the live path; those types are consumed only by the uninvoked `ingestDocumentFast`.

## 7. Document identity, deduplication, ownership

`ingestDocument` rejects trimmed input under 10 characters with status `empty` and the message `Document text is too short`, and rejects normalized text under 10 characters with `Document text could not be normalized`.

It computes `hash = sha256(content)` over the received content string, resolves the tenant from the explicit `userId` when it passes the UUID pattern, otherwise from `documents.user_id` for the supplied `existingDocumentId`.

When `existingDocumentId` is present (the worker always supplies it), the pipeline reuses that id and issues `UPDATE documents SET content_hash = $1 WHERE document_id = $2 AND content_hash IS NULL`, swallowing errors. It does not re-check for duplicates; the worker already did.

When no id is supplied, it selects an existing document by `(user_id, content_hash)` or by `content_hash` alone if the tenant is unresolved, returns a `duplicate` result on hit, and otherwise calls `rawStore.storeDocument(filename, fileType, content)`. `RawStore.storeDocument` compares byte length against `S3_CONTENT_THRESHOLD = Infinity`, so the S3 branch is unreachable and `storeDocumentInline` always runs. That insert writes `filename, file_type, content, s3_key NULL` and **omits both `user_id` and `content_hash`**. The pipeline then patches `content_hash` and `user_id` in two separate statements. Between the insert and those patches the row is unowned and unhashed, so the partial unique index `idx_documents_user_content_hash` cannot protect it.

The worker's own insert, by contrast, writes `content_hash` and `user_id` atomically and relies on the worker-level pre-check plus that unique index.

## 8. Existing-memory context

`getExistingMemories(resolvedUserId)` returns an empty array unless the tenant is a valid UUID and the injected store exposes `getExistingMemoryContext`. It calls that method with `config.extraction.existingMemoryLimit` (40).

`BucketStore.getExistingMemoryContext` delegates to `getTopUserMemories`, which filters `b.user_id = $1::uuid AND b.strength >= $2` where the floor defaults to `config.memory.forgottenThreshold` (0.1) applied to the **stored** column, orders by `strength DESC, importance DESC, last_accessed DESC`, clamps the limit to 1 through 200, and resolves each definition through a correlated subquery selecting the newest non-null `bucket_items.definition`.

These rows are passed unchanged into every section prompt. They are the only cross-call context the extractor receives.

## 9. Sectioning

`smart-processor.ts#splitDocumentIntoSections` is the sole sectioning authority on the live path. Configuration accessors clamp and floor each value: `sectionCharCap` 8000 (minimum 1000), `singleCallThreshold` 6000 (minimum 1000), `minSectionChars` 500 (minimum 100), `maxSections` 20, `sectionConcurrency` 2. `maxSectionChars` is derived as `floor(sectionCharCap * 1.2)`, that is 9600.

If the trimmed text length is at most 6000, the function returns one section with `heading: null`. Otherwise it scans lines with `looksLikeHeading`, which accepts a line under 120 characters matching `^#{1,6}\s+`, `^\d+(\.\d+)*\.?\s+[A-Z]`, a leading keyword from `abstract|introduction|method|methods|methodology|results?|discussion|conclusion|related work|references|background|experiments?|evaluation|appendix|preliminaries|setup`, or an all-caps line of 4 to 60 characters containing at least one letter.

If no heading is found, or at most one section results, it falls back to `splitByParagraphWindows`, which packs blank-line-delimited paragraphs to the 8000-character cap and hard-splits oversized paragraphs, then applies `enforceSectionCaps` and `finalizeSections`.

Otherwise each heading section under 9600 characters is kept intact; longer ones are packed by paragraph when more than one paragraph exists, or hard-split otherwise. Continuation pieces receive the heading suffix `(cont.)`.

`hardSplit` prefers the last `. ` before the cap, falls back to the last newline, and uses a hard cut when neither boundary lies past 50 percent of the cap. `enforceSectionCaps` re-splits any section still over 9600. `finalizeSections` merges a section under 500 characters into its predecessor when the combined length stays within 9600, inheriting the heading if the predecessor had none. `mergeSectionsToLimit` repeatedly merges the adjacent pair with the smallest combined length that fits 9600 until the count reaches 20; if no pair fits it breaks, leaving more than 20 sections and causing a warning to be recorded.

`MAX_DOCUMENT_TOKENS_SINGLE_CALL` (200000) is never read. The single-call decision is character-based, not token-based.

## 10. Extraction prompts and AI invocation

`runWithConcurrency(sections, 2, extractOneSection)` runs a fixed pool of workers pulling from a shared index. Each section produces one AI call.

`extractOneSection` builds the prompt through `buildDocumentExtractionPrompt`, then invokes `callAI`, which binds `aiClient.sendExtraction` when present and `aiClient.sendMessage` otherwise. The ingestion path passes no temperature, token limit, or model override; `config.extraction.maxTokens` and `config.extraction.temperature` are not consumed here.

`buildDocumentExtractionPrompt` assembles a system prompt from a role statement, the domain and field type, one of twelve domain guidance blocks, one of ten field-type guidance blocks, and seven strict rule blocks: label quality, grounding, structural forbidden, contribution and problem, results and metrics, related, significance. It then states the JSON object shape, the target concept count, and `Output ONLY a valid JSON array`.

Target count is `clamp(round(wordCount / 350), 3, 12)`, further capped by `maxConcepts`. With `maxConcepts = 80` the effective range is 3 to 12 per section.

Existing memories are rendered as up to 40 lines of `- label [type]: definition` with the definition truncated to 140 characters, or `- label [type]` when no definition exists. The user prompt is prefixed with `[Domain: ...] [Type: ...] [File: ...] [Section: ...]` and the section text truncated to `max(2000, floor(sectionCharCap * 1.2))`, that is 9600 characters.

Each section receives the same existing-memory list. **No section receives the output of a previous section.** Cross-section coherence comes only from the post-hoc dedupe and the related whitelist.

Response parsing uses `parseJsonArray` from `agent/ai-provider.ts`, which attempts direct parse, a fenced block, a whole-array match, and a whole-object match, throwing `AI_INVALID_JSON` when all fail. `parseConceptsFromResponse` catches and returns an empty array. `filterValidRaw` keeps items whose `label` and `definition` are non-empty strings. `filterStructuralSections` then drops items whose lowercased trimmed label exactly matches one of twelve structural labels: `conclusion`, `conclusions`, `related work`, `references`, `acknowledgments`, `bibliography`, `appendix`, `table of contents`, `abstract`, `introduction`, `overview`, `summary`. The test is exact equality, so `System Overview` survives.

Per-section failures are captured as warning strings and contribute zero concepts. `aiCalls` in the result equals the number of sections, not the number of successful calls.

## 11. Raw filtering, deduplication, related whitelist

After all sections resolve, `processDocumentExtraction` records `rawConceptCount = mergedRaw.length`, then applies `dedupeRawConcepts(filterStructuralSections(mergedRaw)).slice(0, maxConcepts)`.

`dedupeRawConcepts` keys on this module's `normalizeKey`, which lowercases, deletes characters outside `[a-z0-9\s]`, collapses whitespace, and trims. It does not sort words and does not strip modifier suffixes. On collision it keeps the higher importance, breaking ties by longer definition.

`cleanRelatedInRaw` builds an allowed set from the emitted labels plus the supplied existing-memory labels, using the same normalizer. For each item it accepts array or comma-separated string input, trims surrounding quotes, collapses whitespace, requires length 2 to 120, rejects self-references and labels outside the allowed set, deduplicates, and caps at `maxRelatedPerConcept` (4).

The required-concept threshold is `wordCount < 500 -> 1`, `wordCount < 3000 -> 3`, else `10`. Zero accepted concepts throws `EXTRACTION_ZERO_USABLE_CONCEPTS`, marked retryable when warnings exist. Under `AI_STRICT_MODE`, a shortfall throws `EXTRACTION_INSUFFICIENT_CONCEPTS`. Otherwise a shortfall and a rejected-count note are appended to `warnings`.

`config.extraction.retryCount` (2) and `retryDelayMs` (1500) are not read anywhere in this module. There is no extraction-level retry loop. Retry behavior on this path comes only from the embedding generator and the model router.

## 12. Concept materialization and the gates that actually run

`pipeline.createConceptsFromRaw` iterates the raw items and calls `createConceptFromRaw` from `models/concept.model.ts`, which cleans the label to 200 characters, the definition to 2000, and the significance to 500, strips matching surrounding quotes, collapses whitespace, requires label length at least 2 and definition length at least 5, normalizes the type through a fuzzy keyword mapping into the seven-value enum, clamps importance to 1 through 10 with default 5, and keeps at most 20 related strings.

The pipeline then applies `isLowQualityConcept` from `extractor.ts`, which requires label length at least 3 and definition length at least 12, and rejects on `isFragmentLabel` or `definitionRestatesLabel`.

`isFragmentLabel` rejects: length under 3 or over 80; more than 6 words; any `! ? ;`; a comma followed by whitespace; a period followed by whitespace; a trailing word in the connector set (`for, of, the, a, an, in, on, to, with, by, that, which, from, into, about, and, or, as, at`); a leading pronoun with three or more words; any finite verb from a thirty-entry set with three or more words; a single word in the generic stopword set.

`definitionRestatesLabel` extracts content words (length over 3, not in the generic stopword set) from both strings and rejects when: the definition has no content words; fewer than 3 definition content words are absent from the label; label/definition overlap is at least 0.5 with fewer than 4 new words; a `process|act|practice|concept|idea|system|method|notion of X` wrapper whose affix-stripped stem matches the label; the definition equals the label; or the definition contains the label and is shorter than four times its length.

Deduplication here keys on the pipeline's own `normalizeLabel` (space-joined, no sort, no suffix strip) and keeps the higher importance only, with no definition-length tiebreak.

The pipeline then filters `importance >= config.extraction.minConceptImportance` (4).

**`ConceptExtractor.parseAndValidateConcepts` and `parseAndValidateRawConcepts` are not invoked on the live document path.** The injected `this.extractor` instance is never referenced. Consequently the following gates in that module do not run: `cleanLabel` bullet and numbering stripping, `cleanDefinition` and `cleanSignificance` truncation at that layer, the importance-descending sort and slice inside the validator, the accepted-plus-existing related whitelist at that layer, and the second post-materialization quality pass. The effective definition floor is 12 characters from `isLowQualityConcept`, not the 5-character floor in `createConceptFromRaw`.

## 13. Embedding generation

`embedConceptsParallel` clamps concurrency to `max(1, min(8, config.extraction.embeddingConcurrency || 8))`. The underlying value is `EMBEDDING_CONCURRENCY`, default 4, set to 8 in the worker workflow. It processes fixed-size batches with `Promise.allSettled`.

The embedding input is `conceptToText(concept)`, which renders `label: definition`, then ` SIGNIFICANCE: ...` when present, then ` RELATED: a, b, c` when related labels exist. **The related list is part of the embedded text.** `EmbeddingGenerator.generateForConcept` exists and omits related labels, but the pipeline does not call it.

When the lowercased label contains `overview`, `summary`, or `abstract`, the input is replaced with `Summary of the document: This document is about ${label}. ${definition}` plus significance. Because the structural filter is exact-match only, compound overview labels reach this branch.

`EmbeddingGenerator.generate` preprocesses by collapsing whitespace and truncating at `config.embedding.textMaxLength` (8000), preferring the last period or space when that boundary lies past 50 percent of the cap. It consults an instance-local `Map` cache with a 30-minute TTL and a 500-entry ceiling, evicting the oldest inserted key. `generateWithRetry` allows two retries beyond the first attempt with delay `5000 * 2^attempt`, and forces retry on messages containing `cooling down` or `rate limit`, or code `ALL_PROVIDERS_COOLDOWN`, even when the error is flagged non-retryable. `validateEmbedding` requires the dimension returned by `client.getEmbeddingDimension()` when available, otherwise `config.embedding.dimension` (1024), all values finite, and at least one non-zero.

Failures produce a null embedding and an error string `Embedding failed for ${label}: ...`. The pipeline keeps only concepts with a valid embedding. Zero survivors returns status `failed` with `No concepts could be embedded`. Under strict mode, a survivor count below `requiredConceptCount(wordCount)` also returns `failed`.

## 14. Bucket persistence

`storeConcepts` maps concepts to entries carrying `label, definition, conceptType, importance, source, documentId, userId`, with both ids UUID-gated, then dynamically imports `bucket-store` and calls `bulkUpsertBuckets`.

`bulkUpsertBuckets` normalizes every label with the store's `normalizeKey`: lowercase and trim, strip trailing modifier suffixes from a twelve-entry list in fixed array order, delete characters outside `[a-z0-9\s]`, split, sort lexicographically, join with `_`. This is a **different key format** from the three space-joined normalizers used in the pipeline, the smart processor, and the extractor. The store's key is the only one persisted.

Inside one transaction it resolves missing tenants in a batch, pre-selects existing buckets by `normalized = ANY(...) AND (user_id = ANY(...) OR user_id IS NULL)`, and builds a map keyed `${user_id ?? "null"}|${normalized}`. New entries are inserted in a single multi-row statement with `strength` hardcoded to 0.5 and `decay_rate` from `getDecayRate(importance)` (0.10 at importance 8 and above, 0.15 at 5 and above, 0.20 otherwise). `bucket_items` rows are inserted for **every** entry, new and merged. Merged buckets receive one `UPDATE ... FROM (VALUES ...)` applying `GREATEST` on importance, `LEAST(1.0, strength * 0.7 + 1.0 * 0.3)`, `last_accessed = now()`, and `access_count + 1`. That bulk update matches on `bucket_id` alone, with no tenant predicate. A duplicate or unique violation falls back to `bulkUpsertFallback`, which loops `getOrCreateBucket` per entry.

If `bulkUpsertBuckets` throws a non-duplicate error, `storeConcepts` catches it and runs its own sequential `getOrCreateBucket` loop, recording per-concept failures.

`bucketIdByLabel` is keyed by the pipeline's space-joined `normalizeLabel` and is the lookup used by relationship sync and correlation.

The pipeline computes `mergedBucketIds` as `bulkResult.bucketIds.slice(concepts.length - bulkResult.mergedBuckets)`. `bucketIds` preserves input order, so merged entries are not concentrated at the tail. **This slice selects the wrong buckets**, and correlation's exact-merge analysis consequently inspects arbitrary members of the batch. `exactMerges` is set to the total merge count, not the cross-document count.

## 15. Embedding persistence

Valid vectors are collected and passed to `EmbeddingStore.batchStoreEmbeddings`. That method deduplicates by bucket id (last write wins), validates each vector against `config.embedding.dimension`, and issues one multi-row `INSERT ... ON CONFLICT (bucket_id) DO UPDATE SET vector = EXCLUDED.vector, created_at = now()`. Vectors serialize as `[v0,v1,...]` cast to `::vector`. On failure it retries row by row through `storeEmbedding`, swallowing individual errors, and returns the count of validated entries regardless of how many writes succeeded. `created_at` is overwritten on every upsert and therefore records the last vector write, not row creation.

The unique index on `embeddings.bucket_id` enforces one vector per bucket. The distributed vector index `idx_embeddings_vector` is created by `initDatabase` and by `EmbeddingStore.initializeVectorIndex`; ingestion does not create or refresh it explicitly.

## 16. Extraction-derived relationships

`syncDocumentRelationships` requires at least two stored concepts. For each raw concept whose label resolves through `bucketIdByLabel`, it iterates the cleaned `related` array, resolves each target from the map or through `relationshipStore.resolveBucketIdByCanonical(targetLabel, userId, documentId)`, deduplicates on the **sorted** id pair, and emits an edge with `relationType: "related_to"`, `confidence: 0.65` hardcoded, and `sourceText` of the form `source -> target`.

`RelationshipStore.syncFromConcepts` resolves any missing endpoints, stamps metadata `{ method: "extraction", sourceDocumentId, evidence, updatedAt }`, and issues one multi-row insert with `ON CONFLICT (source_bucket, target_bucket, relation_type)` applying `GREATEST` on confidence, `COALESCE` on both UUID endpoints and the tenant, `COALESCE(EXCLUDED.source_text, relationships.source_text)`, and a shallow JSONB concatenation on metadata. It returns the number of prepared edges, not the number of rows written, and returns 0 on any transaction error.

These edges carry `sourceDocumentId` but **not** `targetDocumentId`. The metadata-driven branch of `aggregateDocumentLinks` requires both fields, so extraction edges alone cannot produce document links through that branch.

## 17. Correlation

`pipeline.runCorrelation` requires valid tenant and document UUIDs, dynamically imports `correlation-engine`, and returns an empty outcome on any throw.

`CorrelationEngine.run` reads `config.correlation`: `enabled` true, `minSimilarity` 0.7, `strongSimilarity` 0.8, `maxLinksPerConcept` 5, `maxEdgesPerDocument` 150, `documentTopN` 10. When disabled it returns zeroed counters with `connectionScore` 0.25 if any exact merges were reported.

It first calls `clearDocumentLinks(userId, documentId)`, deleting rows where `source_document_id` matches. This makes each correlation pass destructive for the current document's outgoing links.

`processExactMerges` reads `bucket_id, canonical, document_id` for the supplied `mergedBucketIds` scoped to the tenant, keeps rows whose `document_id` differs from the current document, and emits `shared_memory` entries at confidence 0.95 with link score `clamp(0.55 + min(0.3, count * 0.1) + min(0.1, count / 10))`, written through `saveDocumentLinks` (absolute upsert). Because the pipeline supplies a mis-sliced id list, this stage frequently finds nothing.

`buildSourceEntries` maps labels to bucket ids, validates each embedding against `config.embedding.dimension`, and deduplicates by bucket id.

`collectVectorEdges` calls `searchSimilarForCorrelation` per entry with `excludeDocumentId` set to the current document, `excludeBucketIds` containing the entry itself, threshold 0.7, and limit `maxLinksPerConcept * 3 + 5` (20). That query orders by cosine distance inside a subquery with `LIMIT`, then filters by threshold outside it, so the threshold is applied after the cutoff. Results are filtered again at 0.7, sorted descending, and sliced to 5. Bucket metadata is batch-loaded with a per-run cache. Same-document targets are skipped, pairs are deduplicated on the sorted id join, confidence equals similarity, and collection stops at 150 edges.

Edges are persisted through `syncVectorConnections`, which writes one relationship per edge with metadata `{ method: "vector", similarity, sourceDocumentId, targetDocumentId, evidence }`. Both document ids are present here, which is what enables metadata-based document aggregation.

Document links are then computed from the edge set. `groupTargetDocuments` accumulates edge count, summed confidence, and the set of source bucket ids per target document. Targets are ranked by average confidence then edge count and sliced to 10. For each target the engine loads a centroid (mean of up to 100 vectors ordered by strength then importance, unnormalized) and a label set (up to 200 canonical labels). The score is:

```
centroid available:
  0.45 * cosine(currentCentroid, targetCentroid)
+ 0.35 * jaccard(currentLabels, targetLabels)
+ 0.20 * min(1, edgeCount / max(1, min(sourceCount, max(1, targetLabelCount))))

centroid unavailable:
  0.55 * avgConfidence + 0.35 * jaccard + 0.20 * density
```

`aggregateDocumentLinks` merges rather than overwrites: edge counts add, average confidence is edge-weighted, correlation score and shared bucket count take the maximum. When no links are supplied it derives them from relationship metadata using `0.45 * avgConfidence + 0.35 * min(1, edges / 5) + 0.20 * min(1, edges / 10)`.

Finally `getConnectionStats`, `getRelatedDocuments`, and `getTopConnectedMemories` run in parallel. `getConnectionStats` counts edges whose metadata method is `vector` or `ai`, uses a **hardcoded** strong threshold of 0.75 rather than the configured 0.8, and computes `0.45 * min(1, exact / 2) + 0.30 * min(1, semantic / 5) + 0.15 * min(1, cross / 5) + 0.10 * avgConfidence`, floored at 0.35 when any exact merge exists. Related documents and top memories from the vector pass are merged with the exact-merge results by maximum and confidence respectively.

`relationshipsMapped` in the pipeline result is `syncStored + correlation.edgesStored`. A pair discovered by both extraction and vector similarity is counted twice.

The legacy branch that calls `relationshipMapper.mapFromExtraction` and `discoverCrossDocument` runs only when `relationshipsMapped === 0` **and** no tenant was resolved. The worker always supplies a tenant, so that branch is unreachable on the live document path. `config.relationship.similarityMin` (0.6) and `similarityMax` (0.99) are therefore not exercised during document ingestion.

## 18. Result payloads and telemetry

On success `ingestDocument` returns `DocumentIngestionResultPayload` extended with `errors`, `connections`, `relatedDocuments`, `topConnectedMemories`, and `extraction`, plus `domain` and `fieldType` attached through `(payload as any)`.

`chunksProcessed` is hardcoded to 1 and `chunksFailed` to 0. There is no chunk accounting on the document path. `emptyDocumentResult` sets both to 0 and omits the `domain` and `fieldType` attachments.

`buildExtractionMeta` copies `warnings`, `sectionCount`, `aiCalls`, `rawConceptCount`, `acceptedConceptCount`, and `existingMemoriesProvided` from the smart-processor result, falling back to `rawConcepts.length` for the two counts and 0 for the rest.

The worker normalizes the payload defensively before writing `processing_jobs.result`: `normConn` clamps units and coerces non-negative integers, `normRelated` and `normTop` validate UUIDs and drop invalid rows, `normExtraction` filters warnings to strings. It then writes `fieldType: "other"` and `domain: "general"` as literals in the job result on every branch, including success, while the `documents` row receives the real classification from the payload. The job result and the document record disagree on classification for every successfully ingested document.

`embeddingsGenerated` in the job result is set to `conceptsExtracted`, not to a count of vectors actually written.

## 19. Conversation ingestion

`chat.routes.ts` calls `ingestMessageAsync` for the user message and again for the assistant message immediately after each is stored, passing the existing message id. This happens on both the small-talk fast path and the full retrieval path.

`ingestMessageAsync` pushes a closure onto a module-level `ingestionQueue` array and starts `processQueue` when idle. The queue is in-process, unbounded, non-durable, and instance-local. Tasks are drained sequentially with per-task error capture. Nothing persists the queue, so pending work is lost when a Vercel instance is recycled. `CONVERSATION_IDLE_TIMEOUT_MS` (900000) is not read by this path; there is no session-end trigger, idle timer, or message-count threshold.

`ingestMessage` stores the message if no id was supplied, then calls `normalizer.normalizeMessage`, which applies `cleanText` (the `MARKDOWN_PATTERNS` table), segments into chunks targeting 150 to 250 estimated tokens, and tags each with role, source, session id, timestamp, chunk index, and token estimate. `estimateTokens` counts words, adds `floor(length / 4)` for words longer than 6 characters, and adds 1 for words longer than 12. Chunks are written to `raw_chunks` with `message_id` set, in parallel, with errors swallowed.

`processMessageExtraction` returns empty for content under 20 characters, otherwise builds the single-message system prompt (0 to 5 concepts, `[]` permitted) and sends `${speaker}: ${content.substring(0, 3000)}`. It parses and applies `cleanRelatedInRaw(concepts, [])`, so related labels may only reference other labels emitted in the same call. Failures are swallowed into warnings.

The pipeline materializes concepts, embeds them, and stores them with `documentId` undefined, so conversation buckets carry `document_id NULL`. **No importance filter is applied on this path**, unlike the document path. Relationships are written through `relationshipMapper.mapFromExtraction` at `config.relationship.crossChunkConfidence` (0.7) with `sourceText` truncated to 500 characters, deduplicated on the directed triple, one write per edge with errors swallowed. A final `UPDATE buckets SET user_id` covers any rows left unowned.

`ingestMessage` returns `this.emptyIngestionResult(durationMs, errors)`, which zeroes `conceptsExtracted`, `newBuckets`, `mergedBuckets`, `relationshipsMapped`, `chunksProcessed`, and `chunksFailed`. **Conversation ingestion reports zero counts on success.** The chat route sets `processingStats.responseIngestion` to null regardless, so this payload is not surfaced, but any future consumer of the return value would read zeros.

## 20. Concurrency, failure handling, configuration coverage

Concurrency on the document path: section extraction runs two workers; embedding generation runs up to eight; the three correlation stat queries run in parallel; bucket and embedding writes are single batched statements; relationship writes are sequential per edge in `syncVectorConnections` and single-batch in `syncFromConcepts`. Conversation ingestion is strictly sequential across queued tasks.

Failure containment is per stage. A section failure yields a warning and zero concepts for that section. An embedding failure yields a null vector and an error string. A bucket-write failure falls back to sequential writes. An embedding-store failure falls back to per-row writes. A correlation failure returns an empty outcome. A relationship-sync failure returns 0. Only zero accepted concepts, zero valid embeddings, or a strict-mode shortfall terminate the document as `failed`.

Configuration actually read on the live document path: `extraction.maxConceptsPerDocument`, `minConceptImportance`, `existingMemoryLimit`, `maxRelatedPerConcept`, `sectionCharCap`, `singleCallCharThreshold`, `minSectionChars`, `maxSections`, `sectionConcurrency`, `embeddingConcurrency`; `embedding.dimension`, `textMaxLength`; `memory.forgottenThreshold`; `decay.highImportanceRate`, `defaultRate`, `lowImportanceRate`, `retainWeight`, `accessBoostWeight`; `correlation.*`; `ai.strictMode`, `minConceptsTiny`, `minConceptsSmall`, `minConceptsLarge`, `largeDocumentWords`.

Declared but not read on this path: `extraction.retryCount`, `extraction.retryDelayMs`, `extraction.maxTokens`, `extraction.temperature`, `MAX_DOCUMENT_TOKENS_SINGLE_CALL`, `relationship.similarityMin`, `relationship.similarityMax`, `CONVERSATION_IDLE_TIMEOUT_MS`. `buildDefaultIngestionPipelineConfig` in the type module returns a complete alternative parameter set (15 concepts per chunk, similarity window 0.5 to 0.95, cross-chunk confidence 0.8, concurrency 3) that no reviewed module consumes.

## 21. Defect and drift register

| Item | Location | Effect |
|---|---|---|
| pdfjs layout path unreachable | `parsers/pdf-parser.ts` | Column detection, heading markers, font-size thresholds, and page-band filtering never run; only `pdf-parse` plain text is used |
| Parser `structure` and `sections` discarded | worker, `pipeline.ingestDocument` | Heading detection runs twice; only the smart-processor result affects extraction |
| Markdown headings stripped before classification | `parsers/markdown-parser.ts#stripFormatting` | Markdown classifies as `notes`, not `documentation`, and loses heading-based sectioning |
| CSV text truncated to five data rows | `parsers/text-parser.ts#parseCsv` | Row content beyond the sample never reaches extraction or the stored document |
| JSON text is a reconstruction | `parsers/text-parser.ts#parseJson` | Stored content and content hash describe summaries, not the source document |
| DOCX repeated-line filter | `parsers/docx-parser.ts#removeHeaderFooterLines` | Legitimate repeated body lines removed document-wide at 15 percent frequency |
| `.doc` mapped to `docx` | `documents.routes.ts#FORMAT_MAP` | Legacy binary Word accepted then fails in mammoth |
| Markdown normalization branch never fires | `normalizer.cleanDocumentText` | `fileType` is `.md` with a dot; comparison tests `md` |
| Unowned document window | `raw-store.storeDocumentInline` | Insert omits `user_id` and `content_hash`; unique dedup index cannot protect the row until patched |
| S3 document branch unreachable | `raw-store.ts` | `S3_CONTENT_THRESHOLD = Infinity` |
| Encrypted S3 upload path uninvoked | `documents.routes.ts#processDocumentAsync` | No live path writes an encrypted file copy |
| No cross-section extraction context | `smart-processor.ts` | Each section sees only DB-derived existing memories |
| Extraction retry config unused | `smart-processor.ts` | `retryCount` and `retryDelayMs` never read |
| Extractor validation suite bypassed | `pipeline.createConceptsFromRaw` | `parseAndValidateRawConcepts` not called; injected `ConceptExtractor` instance unused |
| Four normalizer variants, one persisted | pipeline, smart-processor, extractor, bucket-store | In-memory dedupe keys differ from stored keys; only the store's underscore-sorted key is persisted |
| `mergedBucketIds` mis-sliced | `pipeline.storeConcepts` | Assumes merged entries are last; correlation exact-merge analysis inspects wrong buckets |
| Bulk merge update lacks tenant predicate | `bucket-store.bulkUpsertBuckets` | Matches on `bucket_id` only |
| Extraction edges lack `targetDocumentId` | `relationship-store.syncFromConcepts` | Metadata-based document aggregation cannot pair them |
| Duplicate relationship counting | `pipeline.ingestDocument` | `syncStored + edgesStored` counts a pair discovered twice |
| Hardcoded strong threshold 0.75 | `relationship-store.getConnectionStats` | Configured `strongSimilarity` 0.8 unused |
| Job result classification hardcoded | `worker.ts` | Always `other` / `general` while `documents` holds the real classification |
| `embeddingsGenerated` inferred | `worker.ts` | Set to concept count, not vectors written |
| `chunksProcessed` hardcoded 1 | `pipeline.ingestDocument` | No chunk accounting on the document path |
| Upload response state mismatch | `documents.routes.ts` | Returns `processing` while the row is `queued` |
| Upload blob leak on throw | `worker.ts#pickAndProcessOne` | Cleanup only runs on `processJob` return paths |
| Conversation telemetry always zero | `pipeline.ingestMessage` | Returns `emptyIngestionResult` on success |
| Conversation queue non-durable | `pipeline.ts` module scope | In-process array, lost on instance recycle |
| Stage unions disagree three ways | types, worker, frontend types | `picked` undeclared; five declared stages never written |
| `duplicate` status never persisted | worker | Recorded only inside `result` JSONB |
| Unused type surface | `types/ingestion.types.ts` | `IngestionPipelineConfig`, `PreparedChunk`, `MetadataGateResult`, `IngestionEventRow`, `IngestionStatsRow`, `ExtractionFeedbackRow`, `IngestionErrorRow`, `ReprocessorResultPayload` have no live producer or table |