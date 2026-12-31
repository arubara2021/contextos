import { ApiError } from "../api";
import { strengthCategory } from "../constants";
import type {
  BackupResponse,
  ChatHistoryResponse,
  ChatMessage,
  ChatResponse,
  ConceptType,
  Contradiction,
  ContradictionListResponse,
  DocumentContentResponse,
  DocumentDetailResponse,
  DocumentListResponse,
  DocumentMemoriesResponse,
  MemoryListResponse,
  MemoryStats,
  MemoryUpdateParams,
  ProcessingJob,
  ProcessingStage,
  Reminder,
  ReminderAction,
  ReminderCheckResponse,
  ReminderListResponse,
  Session,
  SessionCreated,
  SessionListResponse,
  Settings,
  SettingsUpdateParams,
  UploadAccepted,
  User,
} from "../types";
import {
  buildInjectedMemories,
  computeExportStats,
  INITIAL_MOCK_CONTRADICTIONS,
  INITIAL_MOCK_DOCUMENTS,
  INITIAL_MOCK_HISTORIES,
  INITIAL_MOCK_MEMORIES,
  INITIAL_MOCK_REMINDERS,
  INITIAL_MOCK_SESSIONS,
  INITIAL_MOCK_SETTINGS,
  MOCK_HEALTH,
  MOCK_USER,
  toDocumentMemories,
  toExportBuckets,
  toExportRelationships,
  toMemoryDetail,
  type MockDocumentRecord,
  type MockMemoryRecord,
} from "./mockData";

interface MockRequestOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
  auth?: boolean;
  timeout?: number;
}

interface SimulatedJobState {
  job: ProcessingJob;
  polls: number;
  documentId: string;
  content: string;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

const state: {
  user: User;
  documents: MockDocumentRecord[];
  memories: MockMemoryRecord[];
  sessions: Session[];
  histories: Record<string, ChatMessage[]>;
  reminders: Reminder[];
  contradictions: Contradiction[];
  settings: Settings;
  jobs: Record<string, SimulatedJobState>;
} = {
  user: clone(MOCK_USER),
  documents: clone(INITIAL_MOCK_DOCUMENTS),
  memories: clone(INITIAL_MOCK_MEMORIES),
  sessions: clone(INITIAL_MOCK_SESSIONS),
  histories: clone(INITIAL_MOCK_HISTORIES),
  reminders: clone(INITIAL_MOCK_REMINDERS),
  contradictions: clone(INITIAL_MOCK_CONTRADICTIONS),
  settings: clone(INITIAL_MOCK_SETTINGS),
  jobs: {},
};

const JOB_STAGES: Array<{ stage: ProcessingStage; progress: number; message: string }> = [
  { stage: "parsing", progress: 22, message: "Parsing document structure…" },
  { stage: "chunking", progress: 48, message: "Segmenting semantic sections…" },
  { stage: "embedding", progress: 74, message: "Computing 1024-dim embeddings…" },
  { stage: "storing", progress: 92, message: "Wiring memory graph synapses…" },
  { stage: "complete", progress: 100, message: "Document distilled into memory" },
];

function computeStats(): MemoryStats {
  const bucketsByType: Record<string, number> = {};
  let strongCount = 0;
  let fadingCount = 0;
  let criticalCount = 0;
  let forgottenCount = 0;
  let strengthSum = 0;

  for (const m of state.memories) {
    bucketsByType[m.conceptType] = (bucketsByType[m.conceptType] ?? 0) + 1;
    strengthSum += m.strength;
    if (m.category === "strong") strongCount += 1;
    else if (m.category === "fading") fadingCount += 1;
    else if (m.category === "critical") criticalCount += 1;
    else forgottenCount += 1;
  }

  const totalMessages = Object.values(state.histories).reduce(
    (sum, msgs) => sum + msgs.length,
    0
  );

  return {
    totalBuckets: state.memories.length,
    strongCount,
    fadingCount,
    criticalCount,
    forgottenCount,
    totalRelationships: toExportRelationships(state.memories).length,
    totalMessages,
    totalSessions: state.sessions.length,
    averageStrength:
      state.memories.length > 0
        ? Number((strengthSum / state.memories.length).toFixed(3))
        : 0,
    bucketsByType,
  };
}

function boostMemory(bucketId: string, boostAmount = 0.28): void {
  const target = state.memories.find((m) => m.bucketId === bucketId);
  if (!target) return;
  const next = Math.min(1, Math.max(0.75, target.strength + boostAmount));
  target.strength = Number(next.toFixed(3));
  target.category = strengthCategory(target.strength);
  target.accessCount += 1;
  target.daysSinceAccess = 0;
  target.lastAccessed = new Date().toISOString();
}

function buildMockAssistantReply(query: string, injected: ReturnType<typeof buildInjectedMemories>): string {
  const lower = query.toLowerCase();
  const topLabels = injected.slice(0, 3).map((m) => `**${m.label}**`).join(", ");
  const lead = injected[0];

  if (lower.includes("decay") || lower.includes("forget") || lower.includes("strength")) {
    return `Memory retention follows an exponential Ebbinghaus curve tuned by importance. Active recall in **Dive** or clicking **Reignite** in Cortex boosts retention immediately.\n\nRelevant context pulled: ${topLabels}.`;
  }

  if (lead) {
    return `Based on your workspace notes (${topLabels}):\n\n- **${lead.label}:** ${lead.definition}\n- Retrieved **${injected.length} memories** within the 20-slot forgetting budget across **${new Set(injected.map((i) => i.documentFilename).filter(Boolean)).size || 1} source document(s)**.\n\nAsk a follow-up to trace connected synapses or inspect any cited memory in Cortex.`;
  }

  return "Your ContextOS memory graph is ready. Ask about your retrieval architecture, CockroachDB latency guardrails, or GRPO reranker benchmarks.";
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function handleMockRequest<T>(
  rawPath: string,
  options: MockRequestOptions = {}
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const [pathname, queryStr = ""] = rawPath.split("?");
  const params = new URLSearchParams(queryStr);
  const body = (options.body ?? {}) as Record<string, unknown>;

  await delay(method === "GET" ? 45 : 90);

  // --- Auth & User ---
  if (pathname === "/users/me" && method === "GET") {
    return { user: clone(state.user) } as T;
  }

  if (pathname === "/users/me" && method === "PATCH") {
    if (typeof body.displayName === "string" && body.displayName.trim()) {
      state.user.displayName = body.displayName.trim();
    }
    if (typeof body.email === "string" && body.email.trim()) {
      state.user.email = body.email.trim().toLowerCase();
    }
    state.user.updatedAt = new Date().toISOString();
    return { user: clone(state.user) } as T;
  }

  if (pathname === "/users/me/password" && method === "PATCH") {
    return { message: "Password updated (dev preview)" } as T;
  }

  if ((pathname === "/users/login" || pathname === "/users/register") && method === "POST") {
    return {
      user: clone(state.user),
      token: "dev-preview-token",
    } as T;
  }

  // --- Memories ---
  if (pathname === "/memories/stats" && method === "GET") {
    return computeStats() as T;
  }

  if (pathname === "/memories" && method === "GET") {
    const type = params.get("type") as ConceptType | null;
    const search = params.get("search")?.trim().toLowerCase() ?? "";
    const minStrength = params.has("minStrength") ? Number(params.get("minStrength")) : undefined;
    const maxStrength = params.has("maxStrength") ? Number(params.get("maxStrength")) : undefined;
    const limit = params.has("limit") ? Number(params.get("limit")) : 50;
    const offset = params.has("offset") ? Number(params.get("offset")) : 0;

    let filtered = state.memories.slice();
    if (type) filtered = filtered.filter((m) => m.conceptType === type);
    if (minStrength !== undefined && Number.isFinite(minStrength)) {
      filtered = filtered.filter((m) => m.strength >= minStrength);
    }
    if (maxStrength !== undefined && Number.isFinite(maxStrength)) {
      filtered = filtered.filter((m) => m.strength <= maxStrength);
    }
    if (search) {
      filtered = filtered.filter(
        (m) =>
          m.canonical.toLowerCase().includes(search) ||
          m.items.some((item) => item.definition?.toLowerCase().includes(search))
      );
    }

    const total = filtered.length;
    const sliced = filtered.slice(offset, offset + limit).map((m) => ({
      bucketId: m.bucketId,
      canonical: m.canonical,
      strength: m.strength,
      category: m.category,
      importance: m.importance,
      conceptType: m.conceptType,
      lastAccessed: m.lastAccessed,
      accessCount: m.accessCount,
      daysSinceAccess: m.daysSinceAccess,
      createdAt: m.createdAt,
    }));

    const res: MemoryListResponse = {
      memories: sliced,
      count: sliced.length,
      total,
      offset,
      limit,
    };
    return res as T;
  }

  const memoryDetailMatch = pathname.match(/^\/memories\/([^/]+)$/);
  if (memoryDetailMatch) {
    const bucketId = decodeURIComponent(memoryDetailMatch[1]);
    const idx = state.memories.findIndex((m) => m.bucketId === bucketId);
    if (idx === -1) {
      throw new ApiError(404, "Memory not found");
    }
    const target = state.memories[idx];

    if (method === "GET") {
      return toMemoryDetail(target) as T;
    }
    if (method === "PATCH") {
      const update = body as MemoryUpdateParams;
      if (typeof update.canonical === "string" && update.canonical.trim()) {
        target.canonical = update.canonical.trim();
      }
      if (typeof update.importance === "number" && Number.isFinite(update.importance)) {
        target.importance = Math.max(1, Math.min(10, update.importance));
      }
      if (update.conceptType) {
        target.conceptType = update.conceptType;
      }
      // Also support reignite boost if importance or touch happens
      boostMemory(bucketId, 0.22);
      return { message: "Memory updated", bucketId } as T;
    }
    if (method === "DELETE") {
      state.memories.splice(idx, 1);
      return { message: "Memory deleted", bucketId } as T;
    }
  }

  // --- Sessions ---
  if (pathname === "/sessions" && method === "GET") {
    const res: SessionListResponse = {
      sessions: clone(state.sessions),
      count: state.sessions.length,
    };
    return res as T;
  }

  if (pathname === "/sessions" && method === "POST") {
    const id = `sess-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const title =
      typeof body.title === "string" && body.title.trim()
        ? body.title.trim()
        : "New memory dive";
    const created: SessionCreated = {
      sessionId: id,
      title,
      createdAt: nowIso,
      updatedAt: nowIso,
      messageCount: 0,
    };
    state.sessions.unshift({
      ...created,
      lastMessage: null,
      lastMessageRole: null,
      lastMessageAt: null,
    });
    state.histories[id] = [];
    return created as T;
  }

  const sessionMatch = pathname.match(/^\/sessions\/([^/]+)$/);
  if (sessionMatch) {
    const sessionId = decodeURIComponent(sessionMatch[1]);
    const idx = state.sessions.findIndex((s) => s.sessionId === sessionId);
    if (idx === -1) {
      throw new ApiError(404, "Session not found");
    }
    if (method === "GET") {
      return clone(state.sessions[idx]) as T;
    }
    if (method === "PATCH") {
      if (typeof body.title === "string" && body.title.trim()) {
        state.sessions[idx].title = body.title.trim();
        state.sessions[idx].updatedAt = new Date().toISOString();
      }
      return clone(state.sessions[idx]) as T;
    }
    if (method === "DELETE") {
      state.sessions.splice(idx, 1);
      delete state.histories[sessionId];
      return { message: "Session deleted", sessionId } as T;
    }
  }

  // --- Chat ---
  const historyMatch = pathname.match(/^\/chat\/([^/]+)\/history$/);
  if (historyMatch && method === "GET") {
    const sessionId = decodeURIComponent(historyMatch[1]);
    const msgs = state.histories[sessionId] ?? [];
    const res: ChatHistoryResponse = {
      sessionId,
      messages: msgs.map((m) => ({
        messageId: m.messageId,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
      })),
      count: msgs.length,
    };
    return res as T;
  }

  if (pathname === "/chat" && method === "POST") {
    const messageText = String(body.message ?? "").trim();
    const sessionId = String(body.sessionId ?? state.sessions[0]?.sessionId ?? "sess-new");
    const modelId =
      typeof body.modelId === "string" && body.modelId
        ? body.modelId
        : state.settings.models.default;

    const nowIso = new Date().toISOString();
    const list = (state.histories[sessionId] ??= []);

    list.push({
      messageId: `msg-u-${Date.now()}`,
      sessionId,
      role: "user",
      content: messageText,
      timestamp: nowIso,
    });

    const injected = buildInjectedMemories(state.memories, state.documents, messageText);
    const replyContent = buildMockAssistantReply(messageText, injected);
    const assistantMsg: ChatMessage = {
      messageId: `msg-a-${Date.now() + 1}`,
      sessionId,
      role: "assistant",
      content: replyContent,
      timestamp: new Date(Date.now() + 15).toISOString(),
    };
    list.push(assistantMsg);

    const session = state.sessions.find((s) => s.sessionId === sessionId);
    if (session) {
      session.messageCount = list.length;
      session.lastMessage = replyContent
        .replace(/\*\*/g, "")
        .replace(/[`#]/g, "")
        .slice(0, 120);
      session.lastMessageRole = "assistant";
      session.lastMessageAt = assistantMsg.timestamp;
      session.updatedAt = assistantMsg.timestamp;
      if (session.title === "New memory dive" && messageText) {
        session.title = messageText.slice(0, 48);
      }
    }

    const docMap = new Map<string, { documentId: string; filename: string; memoryCount: number }>();
    for (const item of injected) {
      if (item.documentId && item.documentFilename) {
        const cur = docMap.get(item.documentId) ?? {
          documentId: item.documentId,
          filename: item.documentFilename,
          memoryCount: 0,
        };
        cur.memoryCount += 1;
        docMap.set(item.documentId, cur);
      }
    }

    const chatRes: ChatResponse = {
      message: assistantMsg,
      injectedMemories: injected,
      memoryTrace: injected,
      sourceDocuments: Array.from(docMap.values()),
      relatedDocuments: [],
      connectionConfidence: {
        average: 0.84,
        top: 0.94,
        connectedMemoryCount: injected.length,
      },
      availableMemories: injected,
      totalMemories: state.memories.length,
      knowledgeBase: {
        memoryCount: state.memories.length,
        documentCount: state.documents.length,
        hasKnowledge: true,
      },
      queryAnalysis: {
        keyTerms: messageText
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length > 2)
          .slice(0, 5),
        expandedTerms: ["retrieval", "decay", "cockroachdb"],
        intent: "synthesize",
        specificity: 0.78,
        isAbstractQuery: false,
        preferredTypes: ["decision", "fact"],
        documentScoped: false,
      },
      processingStats: {
        responseIngestion: {
          conceptsStored: 1,
          embeddingsStored: 1,
          metadata: {},
        },
        context: {
          totalCandidates: state.memories.length,
          budgetUsed: injected.length,
          budgetMax: state.settings.memory.maxContextMemories,
          queryAnalysisMs: 14,
          retrievalTimeMs: 28,
          assemblyTimeMs: 9,
        },
        model: {
          modelUsed: modelId,
          modelTimeMs: 310,
        },
        totalDurationMs: 361,
      },
    };

    return chatRes as T;
  }

  // --- Documents ---
  if (pathname === "/documents" && method === "GET") {
    const totalBytes = state.documents.reduce((sum, d) => sum + d.sizeBytes, 0);
    const res: DocumentListResponse = {
      documents: state.documents.map((d) => ({
        documentId: d.documentId,
        filename: d.filename,
        fileType: d.fileType,
        uploadedAt: d.uploadedAt,
      })),
      count: state.documents.length,
      storage: {
        totalSizeBytes: totalBytes,
        totalSizeMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
        objectCount: state.documents.length,
      },
    };
    return res as T;
  }

  if (pathname === "/documents/upload" && method === "POST") {
    const file = options.formData?.get("file") as File | null;
    const filename = file?.name || `uploaded-note-${Date.now()}.md`;
    const ext = filename.split(".").pop()?.toLowerCase() ?? "txt";
    const jobId = `job-${Date.now()}`;
    const docId = `doc-${Date.now()}`;
    const content = file
      ? await file.text().catch(() => `# ${filename}\n\n## Extracted Context\nPreview upload content.`)
      : `# ${filename}\n\n## Extracted Context\nPreview upload content.`;

    const initialJob: ProcessingJob = {
      jobId,
      fileId: docId,
      filename,
      format: ext,
      status: "processing",
      stage: "parsing",
      progress: 18,
      message: "Parsing document structure…",
      result: null,
      error: null,
      startedAt: new Date().toISOString(),
      completedAt: null,
    };

    state.jobs[jobId] = {
      job: initialJob,
      polls: 0,
      documentId: docId,
      content,
    };

    const accepted: UploadAccepted = {
      jobId,
      filename,
      fileType: ext,
      format: ext,
      sizeBytes: file?.size ?? content.length,
      status: "processing",
      s3Key: `preview/${filename}`,
    };
    return accepted as T;
  }

  const jobMatch = pathname.match(/^\/documents\/processing\/([^/]+)$/);
  if (jobMatch && method === "GET") {
    const jobId = decodeURIComponent(jobMatch[1]);
    const entry = state.jobs[jobId];
    if (!entry) {
      throw new ApiError(404, "Processing job not found");
    }
    const stepIdx = Math.min(JOB_STAGES.length - 1, entry.polls);
    const step = JOB_STAGES[stepIdx];
    entry.polls += 1;
    entry.job.stage = step.stage;
    entry.job.progress = step.progress;
    entry.job.message = step.message;

    if (step.stage === "complete" && entry.job.status !== "complete") {
      entry.job.status = "complete";
      entry.job.completedAt = new Date().toISOString();
      const newMemId = `mem-up-${Date.now()}`;
      const newDoc: MockDocumentRecord = {
        documentId: entry.documentId,
        filename: entry.job.filename,
        fileType: entry.job.format,
        domain: "Workspace Uploads",
        uploadedAt: entry.job.completedAt,
        sizeBytes: entry.content.length || 4096,
        content: entry.content,
        chunks: [
          {
            chunkId: `chunk-up-${Date.now()}`,
            textPreview: entry.content.slice(0, 180),
            metadata: { section: "Uploaded Content" },
          },
        ],
        memoryIds: [newMemId],
      };
      state.documents.unshift(newDoc);
      state.memories.unshift({
        bucketId: newMemId,
        canonical: entry.job.filename.replace(/\.[^.]+$/, ""),
        strength: 0.94,
        category: "strong",
        importance: 8,
        conceptType: "fact",
        lastAccessed: entry.job.completedAt,
        accessCount: 1,
        daysSinceAccess: 0,
        createdAt: entry.job.completedAt,
        decayRate: 0.02,
        documentId: entry.documentId,
        items: [
          {
            itemId: `item-up-${Date.now()}`,
            label: "Distilled from upload",
            definition: entry.content.slice(0, 160),
            source: entry.job.filename,
            timestamp: entry.job.completedAt,
          },
        ],
        relationships: [],
        decayCurve: [
          { day: 0, strength: 0.94 },
          { day: 15, strength: 0.72 },
          { day: 30, strength: 0.54 },
        ],
      });
      entry.job.result = {
        fileId: entry.documentId,
        filename: entry.job.filename,
        fieldType: entry.job.format,
        domain: "Workspace Uploads",
        status: "complete",
        chunksCreated: 1,
        conceptsExtracted: 1,
        embeddingsGenerated: 1,
        newBuckets: 1,
        mergedBuckets: 0,
        durationMs: 640,
        errors: [],
      };
    }

    return clone(entry.job) as T;
  }

  const docContentMatch = pathname.match(/^\/documents\/([^/]+)\/content$/);
  if (docContentMatch && method === "GET") {
    const docId = decodeURIComponent(docContentMatch[1]);
    const doc = state.documents.find((d) => d.documentId === docId);
    if (!doc) throw new ApiError(404, "Document not found");
    const res: DocumentContentResponse = {
      documentId: doc.documentId,
      filename: doc.filename,
      content: doc.content,
      contentLength: doc.content.length,
      storedIn: "preview-memory",
      s3Key: `preview/${doc.filename}`,
    };
    return res as T;
  }

  const docMemoriesMatch = pathname.match(/^\/documents\/([^/]+)\/memories$/);
  if (docMemoriesMatch && method === "GET") {
    const docId = decodeURIComponent(docMemoriesMatch[1]);
    const doc = state.documents.find((d) => d.documentId === docId);
    if (!doc) throw new ApiError(404, "Document not found");
    const memories = toDocumentMemories(doc, state.memories);
    const res: DocumentMemoriesResponse = {
      documentId: doc.documentId,
      memories,
      count: memories.length,
    };
    return res as T;
  }

  const docDetailMatch = pathname.match(/^\/documents\/([^/]+)$/);
  if (docDetailMatch) {
    const docId = decodeURIComponent(docDetailMatch[1]);
    const idx = state.documents.findIndex((d) => d.documentId === docId);
    if (idx === -1) throw new ApiError(404, "Document not found");
    const doc = state.documents[idx];

    if (method === "GET") {
      const res: DocumentDetailResponse = {
        document: {
          documentId: doc.documentId,
          filename: doc.filename,
          fileType: doc.fileType,
          uploadedAt: doc.uploadedAt,
          storage: {
            storedIn: "preview-memory",
            s3Key: `preview/${doc.filename}`,
            contentPreview: doc.content.slice(0, 220),
          },
        },
        chunks: doc.chunks,
        chunkCount: doc.chunks.length,
      };
      return res as T;
    }

    if (method === "DELETE") {
      state.documents.splice(idx, 1);
      return { message: "Document removed", documentId: docId } as T;
    }
  }

  // --- Export ---
  if (pathname === "/export/memories" && method === "GET") {
    return {
      exportedAt: new Date().toISOString(),
      totalBuckets: state.memories.length,
      buckets: toExportBuckets(state.memories),
      relationships: toExportRelationships(state.memories),
    } as T;
  }

  if (pathname === "/export/conversations" && method === "GET") {
    return {
      exportedAt: new Date().toISOString(),
      sessions: clone(state.sessions),
      histories: clone(state.histories),
    } as T;
  }

  if (pathname === "/export/backup" && method === "POST") {
    const res: BackupResponse = {
      message: "Snapshot backup created (dev preview)",
      backupKey: `preview/backups/contextos-${Date.now()}.json`,
      downloadUrl: null,
      summary: {
        buckets: state.memories.length,
        documents: state.documents.length,
        sessions: state.sessions.length,
      },
      createdAt: new Date().toISOString(),
    };
    return res as T;
  }

  if (pathname === "/export/stats" && method === "GET") {
    return computeExportStats(
      state.memories,
      state.documents,
      state.sessions,
      state.histories
    ) as T;
  }

  // --- Reminders & Contradictions ---
  if (pathname === "/reminders/check" && method === "GET") {
    const active = state.reminders.filter((r) => !r.dismissed);
    const criticalCount = state.memories.filter((m) => m.category === "critical").length;
    const res: ReminderCheckResponse = {
      hasReminders: active.length > 0,
      reminder: active[0] ? clone(active[0]) : null,
      criticalCount,
    };
    return res as T;
  }

  if (pathname === "/reminders" && method === "GET") {
    const all = params.get("all") === "true";
    const list = all ? state.reminders : state.reminders.filter((r) => !r.dismissed);
    const res: ReminderListResponse = {
      reminders: clone(list),
      count: list.length,
    };
    return res as T;
  }

  const reminderDismissMatch = pathname.match(/^\/reminders\/([^/]+)\/dismiss$/);
  if (reminderDismissMatch && method === "POST") {
    const reminderId = decodeURIComponent(reminderDismissMatch[1]);
    const rem = state.reminders.find((r) => r.reminderId === reminderId);
    if (rem) rem.dismissed = true;
    return { message: "Reminder dismissed", reminderId } as T;
  }

  const reminderActionMatch = pathname.match(/^\/reminders\/([^/]+)\/action$/);
  if (reminderActionMatch && method === "POST") {
    const reminderId = decodeURIComponent(reminderActionMatch[1]);
    const action = body.action as ReminderAction;
    const bucketIds = Array.isArray(body.bucketIds) ? (body.bucketIds as string[]) : [];
    const rem = state.reminders.find((r) => r.reminderId === reminderId);
    if (rem) {
      const targetIds = bucketIds.length
        ? bucketIds
        : rem.memories.map((m) => m.bucketId);
      if (action === "boost" || action === "keep_active") {
        targetIds.forEach((id) => boostMemory(id, 0.32));
      }
      rem.actionTaken = action;
      rem.dismissed = true;
    }
    return { message: "Reminder action applied", reminderId, action } as T;
  }

  if (pathname === "/reminders/contradictions" && method === "GET") {
    const unresolved = state.contradictions.filter((c) => !c.resolved);
    const res: ContradictionListResponse = {
      contradictions: clone(unresolved),
      count: unresolved.length,
    };
    return res as T;
  }

  const contradictionResolveMatch = pathname.match(
    /^\/reminders\/contradictions\/([^/]+)\/resolve$/
  );
  if (contradictionResolveMatch && method === "POST") {
    const contradictionId = decodeURIComponent(contradictionResolveMatch[1]);
    const target = state.contradictions.find((c) => c.contradictionId === contradictionId);
    if (target) target.resolved = true;
    return { message: "Contradiction resolved", contradictionId } as T;
  }

  // --- Settings ---
  if (pathname === "/settings" && method === "GET") {
    return clone(state.settings) as T;
  }

  if (pathname === "/settings" && method === "PATCH") {
    const update = body as SettingsUpdateParams;
    if (typeof update.maxContextMemories === "number") {
      state.settings.memory.maxContextMemories = update.maxContextMemories;
    }
    if (typeof update.checkIntervalHours === "number") {
      state.settings.reminders.checkIntervalHours = update.checkIntervalHours;
    }
    if (typeof update.strongThreshold === "number") {
      state.settings.decay.strongThreshold = update.strongThreshold;
    }
    if (typeof update.fadingThreshold === "number") {
      state.settings.decay.fadingThreshold = update.fadingThreshold;
    }
    if (typeof update.semanticWeight === "number") {
      state.settings.scorer.semanticWeight = update.semanticWeight;
    }
    if (typeof update.strengthWeight === "number") {
      state.settings.scorer.strengthWeight = update.strengthWeight;
    }
    if (typeof update.recencyWeight === "number") {
      state.settings.scorer.recencyWeight = update.recencyWeight;
    }
    return {
      message: "Settings updated (dev preview)",
      updated: clone(update) as Record<string, unknown>,
    } as T;
  }

  // --- Health & Demo ---
  if (pathname === "/health" && method === "GET") {
    return clone(MOCK_HEALTH) as T;
  }

  if (pathname === "/demo/start" && method === "POST") {
    return {
      token: "dev-preview-token",
      user: clone(state.user),
      expiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
      ttlMinutes: 60,
    } as T;
  }

  throw new ApiError(404, `Unhandled mock route: ${method} ${pathname}`);
}
