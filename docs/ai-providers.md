# ContextOS AI Provider Integration

## 1. Provider contract and shared utilities

`backend/src/agent/ai-provider.ts` defines the entire integration surface. Four task types exist: `chat`, `extraction`, `structured`, `embedding`. Every adapter implements `AIProvider`:

```ts
name: string
supportsTask(task: AITask): boolean
chat(request: AIChatRequest): Promise<AIChatResult>
structured<T>(request: AIChatRequest): Promise<T>
embed(request: AIEmbeddingRequest): Promise<AIEmbeddingResult>
healthCheck(request?: AIHealthCheckRequest): Promise<AIHealthResult>
```

`AIChatRequest` carries `systemPrompt`, `userMessage`, optional `model: AIModelRef`, `maxTokens`, `temperature`. `AIChatResult` returns `text`, `provider`, `modelUsed`, `durationMs`. `AIEmbeddingResult` adds `dimension`. Neither result type carries token usage, so no cost or token accounting exists anywhere in the provider layer.

`AIModelRef` holds `provider`, `modelId`, and optional `region`, `endpoint`, `dimensions`, `label`. `parseModelUri` resolves it: strings beginning `arn:` or containing `inference-profile` are forced to provider `bedrock`; a `://` scheme selects the provider through `normalizeProviderName`; query parameters `region`, `endpoint`, `dimensions`, `label` are extracted; no scheme means the supplied default provider. `normalizeProviderName` maps `gemini|googleai|google-ai` to `google`, `nim|nvidia-nim|nvidianim` to `nvidia`, `samba|samba-nova` to `sambanova`.

`AIError` carries `code`, `provider`, `task`, and a `retryable` boolean defaulting to false. `isRetryableAiError` honors that flag for `AIError` instances, otherwise pattern-matches the message for timeout, throttl, rate, 429, 500, 502, 503, 504, connection, network, socket, abort, econnreset, etimedout.

`parseJsonAny` attempts direct parse, then a fenced ```` ```json ```` block, then a whole-array match, then a whole-object match, throwing `AI_EMPTY_RESPONSE` (retryable) on empty input and `AI_INVALID_JSON` (non-retryable) on total failure. `parseJsonArray` wraps a single object into a one-element array. `validateEmbeddingVector` enforces array type, exact dimension, all-finite values, and at least one non-zero element.

## 2. Two configuration planes

Provider configuration is built twice, from the same environment, with different defaults.

**`config.ts` (Zod plane).** `providerDefinitions` covers bedrock, google, groq, sambanova, mistral, nvidia, ollama, openai. Enablement requires the provider flag true *and* credentials present; Bedrock requires both AWS keys. Per-provider defaults: timeout 90000, maxRetries 1, retryDelayMs 700. `supportsJsonMode` is true only for google. `preferredProviderOrder` is `google, sambanova, mistral, groq, nvidia, bedrock, ollama`. `defaultProvider` is the requested `AI_DEFAULT_PROVIDER` if available, else the first available, else `bedrock`. `fallbackProviders` is the requested list intersected with available minus default, else all available minus default. Task model URIs resolve as `AI_CHAT_MODEL` → first available chat model → Bedrock chat URI; extraction falls back to the chat URI; embedding falls back to the Bedrock Titan URI.

**`agent/provider-config.ts` (raw-env plane).** `getCloudProviderDefinitions()` returns only the five cloud providers, in order google, groq, sambanova, mistral, nvidia. It reads `process.env` directly with different fallbacks: timeout 60000, maxRetries 2, retryDelayMs 500. Its `envBool` accepts `on`/`off` in addition to the Zod plane's set. It accepts alias keys the Zod schema does not declare: `GOOGLE_AI_API_KEY`, `GEMINI_API_KEY`, `SAMBA_API_KEY`. It also derives model ids from `AI_CHAT_MODEL`/`AI_EXTRACTION_MODEL`/`AI_EMBEDDING_MODEL` via `modelIdFromUri`, but only when the URI's provider matches.

Both planes read the same explicit `*_TIMEOUT_MS`, `*_MAX_RETRIES`, `*_RETRY_DELAY_MS` variables, so with a fully populated environment they agree. With those variables absent, cloud providers get 60000/2/500 while Bedrock and Ollama get 90000/1/700.

## 3. Registry and order

`agent/provider-registry.ts` composes the live registry. `createCloudProviders()` instantiates `GoogleProvider` for google and `OpenAICompatibleProvider` for the other four. `buildProviderRegistry(existingProviders)` spreads the existing map first, then overwrites same-named entries with cloud instances.

`getDefaultProvider` prefers a requested name present in the registry, then the cloud order, then the first key. `getProviderOrder` builds default → requested fallbacks → cloud order → remaining keys, deduplicated. This order differs from `config.ai.fallbackProviders` (sambanova before groq versus groq before sambanova). In the live wiring, `getProviderOrder` is used only to name the providers passed to the health check; routing uses the `config.ai` values.

## 4. ModelRouter surface and attempt resolution

`ModelRouter` accepts either `{ providers }` or a single `AIProvider` (assigned to `bedrock`). The constructor then runs `ensureProviders()`, constructing any missing provider from the **Zod plane**: `getBedrockClient()`, `new GoogleProvider({name, ...providers.google})`, `OpenAICompatibleProvider` for groq/sambanova/mistral/nvidia, and `OllamaProvider`. `pruneDisabledProviders()` deletes entries whose Zod definition has `enabled === false`. Because the registry already supplied cloud instances, `ensureProviders` skips them, so cloud adapters run on raw-env-plane definitions while Bedrock and Ollama run on Zod-plane definitions.

Public methods and their task mapping:

| Method | Route | Notes |
|---|---|---|
| `send(system, user, _modelKey?)` | chat | third parameter ignored |
| `sendMessage(system, user)` | chat | returns text only |
| `sendExtraction(system, user)` | extraction | |
| `sendStream(system, user, onChunk, _modelKey?)` | chat | calls `onChunk` once with the full text |
| `generateStructured(message, system)` | structured | argument order is message first |
| `generateEmbedding(text)` | embedding | |
| `extractConcepts`, `classifyRelationship`, `analyzeQuery`, `summarize` | chat/extraction | convenience wrappers, no live caller |
| `health()` | all three tasks | not used by dependency injection |
| `getAvailableModels()`, `getModelConfig()`, `hasModel()`, `getDefaultModel()` | none | metadata only |

`getDefaultModel()` returns `config.ai.defaultProvider`, a provider name rather than a model id. `sendStream` performs no streaming; `BedrockClient.sendMessageStream` exists but the router never calls it.

`getTaskAttempts(task)` builds the candidate list in strict order: the resolved task model (`config.ai.models.embedding` for embedding, `.extraction` for extraction and structured, `.chat` otherwise), then `getModelForProvider(config.ai.defaultProvider, task)`, then each entry of `config.ai.fallbackProviders`, then every remaining registry key. Each candidate is dropped unless the provider exists and `supportsTask(task)` is true, and deduplicated on `provider:modelId`.

`getModelForProvider` reads the Zod definitions. For Bedrock it returns `embeddingModelId` with region and dimensions, `extractionModelId || modelId` for extraction/structured, or `modelId` for chat. For other providers it requires `supportsEmbeddings && embeddingModel` for embedding, `extractionModel || chatModel` for extraction/structured, and `chatModel` for chat, attaching `endpoint: baseUrl`.

## 5. Routing execution and cooldown

`routeChat`, `routeStructured`, and `routeEmbedding` share one algorithm:

1. Build attempts, filter through `availableAttempts` (provider exists, supports the task, not cooling down).
2. If none remain, read `soonestCooldownMs()`. If it is greater than 0 and at most 20000, sleep that duration plus 100 ms, clear expired cooldowns, and re-filter once.
3. If still none, throw `AI_ALL_COOLDOWN` (chat/structured) or `AI_EMBEDDING_ALL_COOLDOWN` (embedding), both retryable.
4. Iterate the available attempts **once**. Call `provider.chat`, `provider.structured`, or `provider.embed`. On success return immediately. On failure, classify the error, apply any cooldown, log a warning, and continue to the next provider.
5. If the loop exhausts, throw the last error, or `AI_ROUTE_FAILED` / `AI_STRUCTURED_ROUTE_FAILED` / `AI_EMBEDDING_ROUTE_FAILED` when no error was captured.

The router performs no retry of its own. `config.ai.maxRetries` is consumed only by `BedrockClient.withRetry`; the cloud adapters use their per-definition `maxRetries`. Retry behavior is therefore adapter-internal, and fallback is router-level.

Request parameters are fixed per task. Chat sends `maxTokens: config.bedrock.maxTokens` (4096) and `temperature: 0.7`. Extraction and structured send `maxTokens: config.extraction.maxTokens` (4096) and `temperature: config.extraction.temperature` (0.2). Embedding sends only text and model.

Cooldown state is a `Map<string, number>` of provider name to expiry. `setCooldown` only extends an existing expiry, never shortens it. `soonestCooldownMs` scans **all** entries regardless of task support, so an embedding-only provider's cooldown can trigger the sleep branch for a chat request. State is per router instance; concurrent Vercel instances do not share it.

## 6. Error classification and rate-limit handling

`classifyError` evaluates in order:

| Condition | retryable | cooldownMs |
|---|---|---|
| message matches `retry in Ns`, `try again in Ns`, `after Ns`, `retry-after: N` | true | N × 1000 |
| quota, rate limit, 429, too many | true | `config.ai.providerCooldownMs` (45000) |
| request too large, too large | false | 0 |
| empty response | true | 2000 |
| timeout, timed out, connection, network, socket, abort, econnreset, etimedout, 500, 502, 503, 504 | true | 1000 |
| `AIError` instance | `error.retryable` | 1000 if retryable else 0 |
| fallback `isRetryableMessage` | matched | 1000 if retryable else 0 |

Both cloud adapters read the `retry-after` response header (numeric seconds or HTTP date) and also parse the message, then append `| retry-after:Ns` to the error message. That suffix is what the router's first rule consumes, so a provider-supplied retry delay becomes the cooldown duration.

Both cloud adapters also **break their retry loop when retry-after exceeds 10 seconds**, deliberately delegating the wait to the router's cooldown rather than blocking inside the adapter. Otherwise they sleep `retryAfter × 1000` or `retryDelayMs × 2^attempt`.

`EmbeddingGenerator` adds a third layer: two retries at 5000 ms × 2^attempt, and it forces retry when the message contains `cooling down` or `rate limit`, or when the code is `ALL_PROVIDERS_COOLDOWN`. The router emits `AI_ALL_COOLDOWN` and `AI_EMBEDDING_ALL_COOLDOWN`, neither of which equals that constant; the force-retry still fires because both messages contain "cooling down".

## 7. BedrockClient

Credentials come from `config.aws.accessKeyId` and `secretAccessKey` passed explicitly to the SDK client; the ambient AWS credential chain is not used. The SDK is `require`d only when both keys exist, and clients are cached per region with `maxAttempts: 1`, disabling SDK-level retries. `supportsTask` returns false without credentials.

`buildChatBody` branches on `modelId.includes("nova")`. Nova receives `{messages: [{role: "user", content: [{text}]}], system: [{text}], inferenceConfig: {maxTokens, temperature}}`. Everything else receives the Anthropic shape `{anthropic_version: "bedrock-2023-05-31", max_tokens, temperature, system, messages}`. No Mistral, Llama, or Cohere chat body is implemented.

Response parsing tries `output.message.content` (Converse), then a `content` array filtered to `type === "text"`, then a `completion` string, then `message.content`, throwing `BEDROCK_BAD_RESPONSE` otherwise. Empty content arrays throw `BEDROCK_EMPTY_RESPONSE` (retryable).

Embedding truncates input to `config.embedding.textMaxLength` (8000). Cohere models receive `{texts: [text], input_type: "search_document"}`; all others receive `{inputText}`. Parsing accepts `embedding` or `embeddings[0]`. `embed` then calls `validateEmbeddingVector` against `model.dimensions ?? config.embedding.dimension`.

Every network call is wrapped in `withTimeout` using `Promise.race` at `config.ai.requestTimeoutMs` (90000), throwing `BEDROCK_TIMEOUT` (retryable). `withRetry` allows `config.ai.maxRetries` additional attempts at `retryDelayMs × 2^attempt`; its `isRetryableError` list omits 502 and 504, which the shared classifier includes. Failures surface as `BEDROCK_REQUEST_FAILED`.

`healthCheck` returns unhealthy without credentials, otherwise issues an embed when the resolved model id contains `embed`, or a chat with `maxTokens: 8, temperature: 0`. `getEmbeddingDimension()` returns the configured dimension. The class also exposes `sendMessage`, `sendExtraction`, `generateStructured`, `generateEmbedding`, `extractConcepts`, `classifyRelationship`, `analyzeQuery`, `summarize`, and `sendMessageStream`; the router calls only the four `AIProvider` methods, so these are unreachable through live routing.

## 8. GoogleProvider

Authentication uses the `x-goog-api-key` header. Endpoints are `POST {base}/v1beta/models/{model}:generateContent` and `:embedContent`. `normalizeModelId` strips any scheme, query string, and a leading `models/`.

The request body places the prompt in `system_instruction.parts[].text` and the message in `contents[].parts[].text`. `generationConfig` carries `temperature` (default 0.7) and `maxOutputTokens`, which `maxOutputTokens()` clamps to a hard ceiling of **8192**. When `supportsJsonMode` is true, `structured` sets `generationConfig.responseMimeType = "application/json"`.

Failure handling checks `promptFeedback.blockReason` (`GOOGLE_BLOCKED`), an error object without candidates (`GOOGLE_API_ERROR`), `finishReason === "SAFETY"` (`GOOGLE_SAFETY`), and empty joined parts (`GOOGLE_EMPTY_RESPONSE`, retryable). All three blocking conditions are non-retryable.

Embedding truncates input to 20000 characters and reads `embedding.values`, validating against `request.model.dimensions`, then the definition's `embeddingDimensions`, then skipping the dimension check if both are absent.

`structured` attempts JSON mode first; if that throws a non-retryable `AIError`, it falls through to a second full call in plain mode with the extraction model. Retryable errors propagate immediately. `withRetry` uses the definition's `maxRetries` and `retryDelayMs`, with the retry-after break described above. Getter fallbacks when the definition value is invalid are 90000, 1, and 700.

## 9. OpenAICompatibleProvider

One adapter serves groq, sambanova, mistral, and nvidia. Authentication is `Authorization: Bearer {apiKey}`. Endpoints are `POST {base}/chat/completions` and `POST {base}/embeddings`.

The chat body sends system and user messages, `stream: false`, `temperature` (default 0.7), and `max_tokens` from `capMaxTokens`, whose ceiling is **3072 for groq and 4096 for every other provider**. A requested 4096 is silently reduced to 3072 on groq. `response_format: {type: "json_object"}` is added only when `supportsJsonMode` is true, which defaults to false for all four.

Content extraction accepts `choices[0].message.content`, `choices[0].text`, `message.content`, or `text`, joining array blocks by their `text` field. `finish_reason === "content_filter"` throws a non-retryable error; empty trimmed text throws a retryable one.

Embedding truncates to 20000 characters and accepts `data[0].embedding`, `embedding`, `embeddings[0].embedding`, or `embeddings[0]`. HTTP error messages are drawn from `error.message`, `message`, `detail`, or raw text. Retryability starts from status (408, 425, 429, ≥500), is forced true for quota/rate/limit/exceeded, then forced **false** for any message matching `request too large|too large|token`. That last rule can suppress retry on a rate-limit message that mentions tokens.

## 10. OllamaProvider

Defined inside `model-router.ts`. Configuration comes from `config.ai.providers.ollama` with constructor overrides; base URL defaults to `http://localhost:11434`. `supportsTask` returns false whenever the provider is disabled.

Chat posts `/api/chat` with system and user messages, `stream: false`, and `options: {temperature, num_predict}`. Structured output calls chat and returns `parseJsonArray(text)[0]`, so an object-shaped response yields `undefined`. Embedding posts `/api/embed` with `{model, input}` and reads `embeddings[0]`.

`postJson` uses an `AbortController` at the configured timeout and marks HTTP failures retryable only for status ≥500 or 429. **There is no retry loop in this adapter**; a single attempt is made and the router handles fallback.

## 11. Wiring and consumers

`api/dependencies.ts` constructs `BedrockClient`, adds `OllamaProvider` when enabled, merges cloud adapters through `buildProviderRegistry`, computes `providerOrder`, and passes the registry to `new ModelRouter({providers})`. `checkAIHealth` binds `checkProviderHealth(aiProviders, {names: providerOrder, timeoutMs: 5000})`; `provider-health.ts` defaults to 15000 when unspecified, runs checks in parallel with `Promise.allSettled` and a per-provider `Promise.race` timeout, and aggregates to healthy, degraded, or unhealthy. The router's own `health()` method is not wired.

Consumers bind as follows: `EmbeddingGenerator` receives the router as its `EmbeddingClient`; `QueryAnalyzer` receives it and prefers `generateStructured`, which exists, so the AI query overlay executes; `smart-processor` binds `sendExtraction` when present, which it is; `IngestionPipeline` receives the router as `aiClient`; the retriever binds `modelRouter.generateEmbedding`; `chat.routes` calls `modelRouter.send`.

`EmbeddingGenerator.resolveDimension` probes `client.getEmbeddingDimension()`. `ModelRouter` does not expose that method, so the probe always fails and validation uses `config.embedding.dimension` (1024) rather than the active provider's dimension.

## 12. Limits matrix

| Provider | Output cap | Embed input cap | Retries | Retry delay | JSON mode |
|---|---|---|---|---|---|
| bedrock | none applied | 8000 | `config.ai.maxRetries` (1) | 700 × 2^n | no |
| google | 8192 | 20000 | definition (2) | 500 × 2^n | yes |
| groq | 3072 | 20000 | definition (2) | 500 × 2^n | no |
| sambanova / mistral / nvidia | 4096 | 20000 | definition (2) | 500 × 2^n | no |
| ollama | none applied | none | 0 | n/a | no |

Query embeddings bypass `EmbeddingGenerator` entirely: the retriever's `embedOnce` sends the joined term string straight to `generateEmbedding`, so only the provider-level truncation applies.

## 13. Defect and drift register

| Item | Effect |
|---|---|
| `send`/`sendStream` ignore `_modelKey` | UI model selection has no effect on routing |
| `chat.routes` passes `validated.message` as the third `send` argument | harmless only because the parameter is ignored |
| `sendStream` is not streaming | single callback with the full text; `sendMessageStream` never called |
| Two configuration planes with different defaults and orders | cloud adapters use 60000/2/500 when env vars are absent; registry order differs from router order |
| `getDefaultModel()` returns a provider name | misleading metadata |
| `getEmbeddingDimension` absent on the router | dynamic dimension probe always falls back to 1024 |
| `soonestCooldownMs` ignores task support | unrelated provider cooldown can delay a request |
| `AI_ALL_COOLDOWN` vs `ALL_PROVIDERS_COOLDOWN` | code check never matches; message substring rescues it |
| Bedrock retry list omits 502/504 | inconsistent with the shared classifier |
| OpenAI-compatible `/token/` non-retryable rule | can suppress retry on token-mentioning rate limits |
| groq 3072 ceiling | extraction requests of 4096 silently reduced |
| `classifyRelationship`, `analyzeQuery`, `summarize`, `extractConcepts` | no live caller; `AI_RELATIONSHIP_TYPING_ENABLED` never consumed |
| No usage fields on results | no token or cost accounting |
| No router-level concurrency limit or queue | parallel section and embedding fan-out is unbounded at the provider boundary |