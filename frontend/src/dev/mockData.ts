import type {
  ChatMessage,
  Contradiction,
  DecayCurvePoint,
  DocumentMemoryRef,
  ExportStatsResponse,
  HealthResponse,
  InjectedMemory,
  MemoryDetailResponse,
  MemoryItem,
  MemoryRelationship,
  MemorySummary,
  Reminder,
  Session,
  Settings,
  User,
} from "../types";
import type { CortexExportBucket, CortexExportRelationship } from "../api";

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();
const daysAgo = (d: number) => new Date(now - d * 86400_000).toISOString();

export const MOCK_USER: User = {
  userId: "dev-preview-user-0000-0000-000000000001",
  email: "preview@contextos.local",
  displayName: "Vera Lindqvist",
  createdAt: daysAgo(42),
  updatedAt: hoursAgo(3),
};

export interface MockDocumentRecord {
  documentId: string;
  filename: string;
  fileType: string;
  domain: string;
  uploadedAt: string;
  sizeBytes: number;
  content: string;
  chunks: Array<{
    chunkId: string;
    textPreview: string;
    metadata: Record<string, unknown>;
  }>;
  memoryIds: string[];
}

export interface MockMemoryRecord extends MemorySummary {
  decayRate: number;
  documentId: string | null;
  items: MemoryItem[];
  relationships: MemoryRelationship[];
  decayCurve: DecayCurvePoint[];
}

function buildDecayCurve(strength: number, decayRate: number): DecayCurvePoint[] {
  const points: DecayCurvePoint[] = [];
  for (let day = 0; day <= 30; day += 3) {
    const projected = Math.max(0.03, Math.min(1, strength * Math.exp(-decayRate * day)));
    points.push({ day, strength: Number(projected.toFixed(3)) });
  }
  return points;
}

export const INITIAL_MOCK_DOCUMENTS: MockDocumentRecord[] = [
  {
    documentId: "doc-arch-notes",
    filename: "architecture-notes.md",
    fileType: "md",
    domain: "Distributed Systems",
    uploadedAt: daysAgo(6),
    sizeBytes: 18420,
    content: `# ContextOS Retrieval & Decay Architecture

## Two-Stage Hybrid Retrieval
ContextOS scores candidate memory buckets using semantic vector distance combined with Ebbinghaus retention strength and recency weight. Every query first classifies intent and specificity before allocating slots inside the 20-memory forgetting budget.

## CockroachDB Vector Indexing
All memory embeddings (1024-dim Titan v2) live alongside transactional bucket rows in CockroachDB. Filtering on \`user_id\` and \`strength >= 0.1\` happens inside the same ACID read transaction as relationship traversal.

## Relationship Traversal Rules
Typed edges (\`causes\`, \`requires\`, \`evolves_into\`, \`part_of\`, \`replaces\`) propagate activation energy up to one hop during retrieval. Contradictions flagged against existing decisions emit an explicit alert rather than silently overwriting prior context.
`,
    chunks: [
      {
        chunkId: "chunk-arch-1",
        textPreview:
          "ContextOS scores candidate memory buckets using semantic vector distance combined with Ebbinghaus retention strength and recency weight.",
        metadata: { section: "Two-Stage Hybrid Retrieval", tokens: 142 },
      },
      {
        chunkId: "chunk-arch-2",
        textPreview:
          "All memory embeddings (1024-dim Titan v2) live alongside transactional bucket rows in CockroachDB.",
        metadata: { section: "CockroachDB Vector Indexing", tokens: 128 },
      },
    ],
    memoryIds: ["mem-1", "mem-2", "mem-3", "mem-4", "mem-11"],
  },
  {
    documentId: "doc-crdb-spec",
    filename: "cockroach-vector-spec.pdf",
    fileType: "pdf",
    domain: "Distributed Systems",
    uploadedAt: daysAgo(11),
    sizeBytes: 412800,
    content: `# CockroachDB Distributed Storage & Vector Spec

## Multi-Region Leaseholder Locality
Store tenant memory buckets pinned to primary regional leaseholders so p95 retrieval stays below 45ms. Cross-region backups replicate asynchronously to S3 object storage.

## Connection Pool Guardrails
Keep pg pool max connections at 12 per worker pod to avoid saturation during concurrent PDF ingestion bursts. Retry serialization failures (SQLSTATE 40001) with jittered exponential backoff.

## Cold Storage Archival
Buckets decaying below the 0.10 forgotten threshold remain excluded from default Dive injection while remaining searchable in the Archive cold vault.
`,
    chunks: [
      {
        chunkId: "chunk-crdb-1",
        textPreview:
          "Store tenant memory buckets pinned to primary regional leaseholders so p95 retrieval stays below 45ms.",
        metadata: { section: "Multi-Region Leaseholder Locality", page: 1 },
      },
      {
        chunkId: "chunk-crdb-2",
        textPreview:
          "Keep pg pool max connections at 12 per worker pod to avoid saturation during concurrent PDF ingestion bursts.",
        metadata: { section: "Connection Pool Guardrails", page: 2 },
      },
    ],
    memoryIds: ["mem-2", "mem-5", "mem-6", "mem-12", "mem-14"],
  },
  {
    documentId: "doc-grpo-log",
    filename: "grpo-training-log.md",
    fileType: "md",
    domain: "Model Alignment",
    uploadedAt: daysAgo(3),
    sizeBytes: 24960,
    content: `# GRPO Reranker Training Log

## Group Relative Policy Optimization
Trained lightweight context reranker over 4,800 retrieval trajectories using group size G=8. Reward combines citation precision, diversity across source documents, and latency budget compliance.

## KL Divergence Calibration
Holding beta=0.04 prevented policy collapse on long technical queries while improving top-5 recall by +11.4% over raw cosine similarity.

## Production Rollout Gate
Shadow evaluation runs on 10% of Dive sessions before promoting weights to the default Bedrock orchestration path.
`,
    chunks: [
      {
        chunkId: "chunk-grpo-1",
        textPreview:
          "Trained lightweight context reranker over 4,800 retrieval trajectories using group size G=8.",
        metadata: { section: "Group Relative Policy Optimization", tokens: 164 },
      },
      {
        chunkId: "chunk-grpo-2",
        textPreview:
          "Holding beta=0.04 prevented policy collapse on long technical queries while improving top-5 recall by +11.4%.",
        metadata: { section: "KL Divergence Calibration", tokens: 118 },
      },
    ],
    memoryIds: ["mem-7", "mem-8", "mem-9", "mem-13"],
  },
  {
    documentId: "doc-q4-roadmap",
    filename: "q4-roadmap.txt",
    fileType: "txt",
    domain: "Product Strategy",
    uploadedAt: daysAgo(19),
    sizeBytes: 9640,
    content: `# Q4 ContextOS Product Roadmap

## Spatial Cortex Navigation
Ship core-to-document drill-down layouts (Constellation, Orbit, Timeline) with mobile drag-to-dismiss inspection sheets.

## Systematic Signal System
Adopt the light-default Cobalt & Porcelain visual system with porcelain canvas, ink navy text, electric cobalt structure, acid-lime signal accents, and purposeful motion.

## Legacy Telemetry Cleanup
Deprecate verbose polling diagnostics in favor of clean pipeline progress stages during document ingestion.
`,
    chunks: [
      {
        chunkId: "chunk-q4-1",
        textPreview:
          "Ship core-to-document drill-down layouts (Constellation, Orbit, Timeline) with mobile drag-to-dismiss inspection sheets.",
        metadata: { section: "Spatial Cortex Navigation", tokens: 96 },
      },
    ],
    memoryIds: ["mem-10", "mem-15"],
  },
];

export const INITIAL_MOCK_MEMORIES: MockMemoryRecord[] = [
  {
    bucketId: "mem-1",
    canonical: "Two-stage hybrid retrieval",
    strength: 0.92,
    category: "strong",
    importance: 9,
    conceptType: "decision",
    lastAccessed: hoursAgo(4),
    accessCount: 18,
    daysSinceAccess: 0.2,
    createdAt: daysAgo(14),
    decayRate: 0.02,
    documentId: "doc-arch-notes",
    items: [
      {
        itemId: "item-1a",
        label: "Semantic + Strength + Recency",
        definition:
          "Combines 1024-dim vector similarity (0.55), retention strength (0.25), and recency (0.20) inside a 20-slot budget.",
        source: "architecture-notes.md",
        timestamp: daysAgo(6),
      },
    ],
    relationships: [
      {
        relationshipId: "rel-1",
        connectedBucketId: "mem-2",
        connectedBucketName: "CockroachDB vector storage",
        relationType: "requires",
        confidence: 0.91,
        direction: "outgoing",
      },
      {
        relationshipId: "rel-2",
        connectedBucketId: "mem-7",
        connectedBucketName: "GRPO context reranker",
        relationType: "evolves_into",
        confidence: 0.84,
        direction: "outgoing",
      },
    ],
    decayCurve: buildDecayCurve(0.92, 0.02),
  },
  {
    bucketId: "mem-2",
    canonical: "CockroachDB vector storage",
    strength: 0.88,
    category: "strong",
    importance: 9,
    conceptType: "fact",
    lastAccessed: hoursAgo(9),
    accessCount: 15,
    daysSinceAccess: 0.4,
    createdAt: daysAgo(18),
    decayRate: 0.022,
    documentId: "doc-crdb-spec",
    items: [
      {
        itemId: "item-2a",
        label: "Single-transaction metadata + vector read",
        definition:
          "Embeddings and bucket retention metadata live together so strength filtering happens atomically.",
        source: "cockroach-vector-spec.pdf",
        timestamp: daysAgo(11),
      },
    ],
    relationships: [
      {
        relationshipId: "rel-1",
        connectedBucketId: "mem-1",
        connectedBucketName: "Two-stage hybrid retrieval",
        relationType: "requires",
        confidence: 0.91,
        direction: "incoming",
      },
      {
        relationshipId: "rel-3",
        connectedBucketId: "mem-5",
        connectedBucketName: "Pool saturation on PDF bursts",
        relationType: "causes",
        confidence: 0.78,
        direction: "outgoing",
      },
    ],
    decayCurve: buildDecayCurve(0.88, 0.022),
  },
  {
    bucketId: "mem-3",
    canonical: "20-memory forgetting budget",
    strength: 0.84,
    category: "strong",
    importance: 8,
    conceptType: "decision",
    lastAccessed: daysAgo(1),
    accessCount: 12,
    daysSinceAccess: 1,
    createdAt: daysAgo(15),
    decayRate: 0.025,
    documentId: "doc-arch-notes",
    items: [
      {
        itemId: "item-3a",
        label: "Hard context ceiling",
        definition:
          "Caps injected memories at 20 per Dive turn to preserve reasoning clarity and prevent prompt bloat.",
        source: "architecture-notes.md",
        timestamp: daysAgo(6),
      },
    ],
    relationships: [
      {
        relationshipId: "rel-4",
        connectedBucketId: "mem-4",
        connectedBucketName: "Contradiction detection alert",
        relationType: "related_to",
        confidence: 0.73,
        direction: "outgoing",
      },
    ],
    decayCurve: buildDecayCurve(0.84, 0.025),
  },
  {
    bucketId: "mem-4",
    canonical: "Contradiction detection alert",
    strength: 0.76,
    category: "strong",
    importance: 8,
    conceptType: "code",
    lastAccessed: daysAgo(2),
    accessCount: 9,
    daysSinceAccess: 2,
    createdAt: daysAgo(12),
    decayRate: 0.03,
    documentId: "doc-arch-notes",
    items: [
      {
        itemId: "item-4a",
        label: "Non-destructive conflict surface",
        definition:
          "Records conflicting statements in contradictions table instead of silently overwriting prior architectural decisions.",
        source: "architecture-notes.md",
        timestamp: daysAgo(6),
      },
    ],
    relationships: [
      {
        relationshipId: "rel-4",
        connectedBucketId: "mem-3",
        connectedBucketName: "20-memory forgetting budget",
        relationType: "related_to",
        confidence: 0.73,
        direction: "incoming",
      },
    ],
    decayCurve: buildDecayCurve(0.76, 0.03),
  },
  {
    bucketId: "mem-5",
    canonical: "Pool saturation on PDF bursts",
    strength: 0.56,
    category: "fading",
    importance: 8,
    conceptType: "problem",
    lastAccessed: daysAgo(7),
    accessCount: 6,
    daysSinceAccess: 7,
    createdAt: daysAgo(21),
    decayRate: 0.045,
    documentId: "doc-crdb-spec",
    items: [
      {
        itemId: "item-5a",
        label: "Mitigation: max 12 connections",
        definition:
          "Concurrent multi-document PDF ingestion spiked pool wait times above 900ms until pool cap and SQLSTATE 40001 jitter retry were enforced.",
        source: "cockroach-vector-spec.pdf",
        timestamp: daysAgo(11),
      },
    ],
    relationships: [
      {
        relationshipId: "rel-3",
        connectedBucketId: "mem-2",
        connectedBucketName: "CockroachDB vector storage",
        relationType: "causes",
        confidence: 0.78,
        direction: "incoming",
      },
      {
        relationshipId: "rel-5",
        connectedBucketId: "mem-6",
        connectedBucketName: "SQLSTATE 40001 backoff retry",
        relationType: "requires",
        confidence: 0.88,
        direction: "outgoing",
      },
    ],
    decayCurve: buildDecayCurve(0.56, 0.045),
  },
  {
    bucketId: "mem-6",
    canonical: "SQLSTATE 40001 backoff retry",
    strength: 0.62,
    category: "fading",
    importance: 7,
    conceptType: "code",
    lastAccessed: daysAgo(5),
    accessCount: 7,
    daysSinceAccess: 5,
    createdAt: daysAgo(17),
    decayRate: 0.04,
    documentId: "doc-crdb-spec",
    items: [
      {
        itemId: "item-6a",
        label: "Transaction serialization handler",
        definition:
          "Retries CockroachDB serialization conflicts with jittered exponential backoff up to 4 attempts.",
        source: "cockroach-vector-spec.pdf",
        timestamp: daysAgo(11),
      },
    ],
    relationships: [
      {
        relationshipId: "rel-5",
        connectedBucketId: "mem-5",
        connectedBucketName: "Pool saturation on PDF bursts",
        relationType: "requires",
        confidence: 0.88,
        direction: "incoming",
      },
    ],
    decayCurve: buildDecayCurve(0.62, 0.04),
  },
  {
    bucketId: "mem-7",
    canonical: "GRPO context reranker",
    strength: 0.81,
    category: "strong",
    importance: 9,
    conceptType: "entity",
    lastAccessed: hoursAgo(14),
    accessCount: 11,
    daysSinceAccess: 0.6,
    createdAt: daysAgo(9),
    decayRate: 0.024,
    documentId: "doc-grpo-log",
    items: [
      {
        itemId: "item-7a",
        label: "Group size G=8 trajectory training",
        definition:
          "Trained across 4,800 retrieval trajectories rewarding citation precision and cross-document diversity.",
        source: "grpo-training-log.md",
        timestamp: daysAgo(3),
      },
    ],
    relationships: [
      {
        relationshipId: "rel-2",
        connectedBucketId: "mem-1",
        connectedBucketName: "Two-stage hybrid retrieval",
        relationType: "evolves_into",
        confidence: 0.84,
        direction: "incoming",
      },
      {
        relationshipId: "rel-6",
        connectedBucketId: "mem-8",
        connectedBucketName: "KL beta 0.04 calibration",
        relationType: "part_of",
        confidence: 0.86,
        direction: "outgoing",
      },
    ],
    decayCurve: buildDecayCurve(0.81, 0.024),
  },
  {
    bucketId: "mem-8",
    canonical: "KL beta 0.04 calibration",
    strength: 0.48,
    category: "fading",
    importance: 7,
    conceptType: "fact",
    lastAccessed: daysAgo(9),
    accessCount: 5,
    daysSinceAccess: 9,
    createdAt: daysAgo(14),
    decayRate: 0.05,
    documentId: "doc-grpo-log",
    items: [
      {
        itemId: "item-8a",
        label: "+11.4% top-5 recall gain",
        definition:
          "Holding KL penalty beta at 0.04 avoids policy collapse on multi-hop technical queries.",
        source: "grpo-training-log.md",
        timestamp: daysAgo(3),
      },
    ],
    relationships: [
      {
        relationshipId: "rel-6",
        connectedBucketId: "mem-7",
        connectedBucketName: "GRPO context reranker",
        relationType: "part_of",
        confidence: 0.86,
        direction: "incoming",
      },
    ],
    decayCurve: buildDecayCurve(0.48, 0.05),
  },
  {
    bucketId: "mem-9",
    canonical: "Shadow eval rollout gate",
    strength: 0.24,
    category: "critical",
    importance: 8,
    conceptType: "event",
    lastAccessed: daysAgo(16),
    accessCount: 3,
    daysSinceAccess: 16,
    createdAt: daysAgo(20),
    decayRate: 0.06,
    documentId: "doc-grpo-log",
    items: [
      {
        itemId: "item-9a",
        label: "10% Dive traffic shadow run",
        definition:
          "Evaluate reranker candidate scores asynchronously on 10% of Dive queries before promoting to production.",
        source: "grpo-training-log.md",
        timestamp: daysAgo(3),
      },
    ],
    relationships: [
      {
        relationshipId: "rel-7",
        connectedBucketId: "mem-7",
        connectedBucketName: "GRPO context reranker",
        relationType: "requires",
        confidence: 0.79,
        direction: "outgoing",
      },
    ],
    decayCurve: buildDecayCurve(0.24, 0.06),
  },
  {
    bucketId: "mem-10",
    canonical: "Cobalt & Porcelain light-default UI",
    strength: 0.79,
    category: "strong",
    importance: 7,
    conceptType: "preference",
    lastAccessed: hoursAgo(6),
    accessCount: 10,
    daysSinceAccess: 0.25,
    createdAt: daysAgo(8),
    decayRate: 0.025,
    documentId: "doc-q4-roadmap",
    items: [
      {
        itemId: "item-10a",
        label: "Blueprint instrument visual posture",
        definition:
          "Prefer Cobalt & Porcelain (#EEF1F6 canvas, #1D4FFF cobalt, #CCF44F lime signal) with Porcelain light mode and Ink Navy dark mode over muted warm palettes.",
        source: "q4-roadmap.txt",
        timestamp: daysAgo(8),
      },
    ],
    relationships: [],
    decayCurve: buildDecayCurve(0.79, 0.025),
  },
  {
    bucketId: "mem-11",
    canonical: "Amazon Nova Pro default model",
    strength: 0.31,
    category: "critical",
    importance: 8,
    conceptType: "preference",
    lastAccessed: daysAgo(13),
    accessCount: 4,
    daysSinceAccess: 13,
    createdAt: daysAgo(22),
    decayRate: 0.055,
    documentId: "doc-arch-notes",
    items: [
      {
        itemId: "item-11a",
        label: "Primary Bedrock reasoning tier",
        definition:
          "Use amazon.nova-pro-v1:0 for complex multi-document synthesis and Nova Lite for fast summarization.",
        source: "architecture-notes.md",
        timestamp: daysAgo(6),
      },
    ],
    relationships: [
      {
        relationshipId: "rel-8",
        connectedBucketId: "mem-1",
        connectedBucketName: "Two-stage hybrid retrieval",
        relationType: "related_to",
        confidence: 0.69,
        direction: "outgoing",
      },
    ],
    decayCurve: buildDecayCurve(0.31, 0.055),
  },
  {
    bucketId: "mem-12",
    canonical: "Regional leaseholder pinning",
    strength: 0.19,
    category: "critical",
    importance: 7,
    conceptType: "decision",
    lastAccessed: daysAgo(18),
    accessCount: 2,
    daysSinceAccess: 18,
    createdAt: daysAgo(24),
    decayRate: 0.065,
    documentId: "doc-crdb-spec",
    items: [
      {
        itemId: "item-12a",
        label: "Sub-45ms p95 regional reads",
        definition:
          "Pin user memory partitions to nearest regional leaseholder while replicating backups asynchronously.",
        source: "cockroach-vector-spec.pdf",
        timestamp: daysAgo(11),
      },
    ],
    relationships: [
      {
        relationshipId: "rel-9",
        connectedBucketId: "mem-2",
        connectedBucketName: "CockroachDB vector storage",
        relationType: "part_of",
        confidence: 0.82,
        direction: "outgoing",
      },
    ],
    decayCurve: buildDecayCurve(0.19, 0.065),
  },
  {
    bucketId: "mem-13",
    canonical: "Titan v2 1024-dim embeddings",
    strength: 0.72,
    category: "strong",
    importance: 7,
    conceptType: "fact",
    lastAccessed: daysAgo(3),
    accessCount: 8,
    daysSinceAccess: 3,
    createdAt: daysAgo(16),
    decayRate: 0.03,
    documentId: "doc-grpo-log",
    items: [
      {
        itemId: "item-13a",
        label: "Normalized embedding dimension",
        definition:
          "All chunk and bucket vectors share 1024 dimensions via Bedrock Titan Embed Text v2.",
        source: "grpo-training-log.md",
        timestamp: daysAgo(3),
      },
    ],
    relationships: [],
    decayCurve: buildDecayCurve(0.72, 0.03),
  },
  {
    bucketId: "mem-14",
    canonical: "Legacy v1 chunker deprecation",
    strength: 0.07,
    category: "forgotten",
    importance: 4,
    conceptType: "event",
    lastAccessed: daysAgo(34),
    accessCount: 1,
    daysSinceAccess: 34,
    createdAt: daysAgo(38),
    decayRate: 0.08,
    documentId: "doc-crdb-spec",
    items: [
      {
        itemId: "item-14a",
        label: "Replaced by semantic boundary splitter",
        definition:
          "Fixed-character 512-byte chunking dropped heading context and was retired in favor of markdown-aware chunking.",
        source: "cockroach-vector-spec.pdf",
        timestamp: daysAgo(34),
      },
    ],
    relationships: [],
    decayCurve: buildDecayCurve(0.07, 0.08),
  },
  {
    bucketId: "mem-15",
    canonical: "Verbose polling diagnostics removal",
    strength: 0.05,
    category: "forgotten",
    importance: 3,
    conceptType: "problem",
    lastAccessed: daysAgo(39),
    accessCount: 1,
    daysSinceAccess: 39,
    createdAt: daysAgo(41),
    decayRate: 0.085,
    documentId: "doc-q4-roadmap",
    items: [
      {
        itemId: "item-15a",
        label: "Replaced by stage progress rail",
        definition:
          "Raw polling logs cluttered the Archive drawer and were replaced with the 7-stage PipelineRail.",
        source: "q4-roadmap.txt",
        timestamp: daysAgo(39),
      },
    ],
    relationships: [],
    decayCurve: buildDecayCurve(0.05, 0.085),
  },
];

export const INITIAL_MOCK_SESSIONS: Session[] = [
  {
    sessionId: "sess-retrieval-audit",
    title: "Hybrid retrieval & CockroachDB latency",
    createdAt: daysAgo(4),
    updatedAt: hoursAgo(2),
    messageCount: 4,
    lastMessage:
      "Pinning regional leaseholders and capping pg pool at 12 keeps p95 vector reads under 45ms.",
    lastMessageRole: "assistant",
    lastMessageAt: hoursAgo(2),
  },
  {
    sessionId: "sess-grpo-tuning",
    title: "GRPO reranker KL calibration",
    createdAt: daysAgo(2),
    updatedAt: hoursAgo(18),
    messageCount: 2,
    lastMessage:
      "Holding beta=0.04 yielded +11.4% top-5 recall over cosine similarity across 4,800 trajectories.",
    lastMessageRole: "assistant",
    lastMessageAt: hoursAgo(18),
  },
  {
    sessionId: "sess-q4-design",
    title: "Cobalt & Porcelain & Cortex sheet polish",
    createdAt: daysAgo(7),
    updatedAt: daysAgo(3),
    messageCount: 2,
    lastMessage:
      "Mobile inspector sheets dismiss with velocity projection and clear the bottom dock cleanly.",
    lastMessageRole: "assistant",
    lastMessageAt: daysAgo(3),
  },
];

export const INITIAL_MOCK_HISTORIES: Record<string, ChatMessage[]> = {
  "sess-retrieval-audit": [
    {
      messageId: "msg-101",
      sessionId: "sess-retrieval-audit",
      role: "user",
      content: "How do we keep CockroachDB vector retrieval fast under PDF ingestion bursts?",
      timestamp: hoursAgo(3),
    },
    {
      messageId: "msg-102",
      sessionId: "sess-retrieval-audit",
      role: "assistant",
      content:
        "Two guardrails keep p95 retrieval below 45ms:\n\n1. **Connection pool cap (`max: 12`)** per worker pod prevents concurrent PDF ingestion bursts from saturating CockroachDB.\n2. **Jittered backoff on `SQLSTATE 40001`** cleanly resolves serialization retries without dropping chunks.\n\nBecause your **1024-dim Titan v2 embeddings** live in the same transactional store as bucket strength, filtering `strength >= 0.1` happens in a single read.",
      timestamp: hoursAgo(3),
    },
    {
      messageId: "msg-103",
      sessionId: "sess-retrieval-audit",
      role: "user",
      content: "What about multi-region read latency?",
      timestamp: hoursAgo(2),
    },
    {
      messageId: "msg-104",
      sessionId: "sess-retrieval-audit",
      role: "assistant",
      content:
        "Pinning regional leaseholders keeps hot bucket reads local while S3 snapshots replicate asynchronously. That also protects the **20-memory forgetting budget** assembly stage from cross-region tail spikes.",
      timestamp: hoursAgo(2),
    },
  ],
  "sess-grpo-tuning": [
    {
      messageId: "msg-201",
      sessionId: "sess-grpo-tuning",
      role: "user",
      content: "Summarize the KL calibration results from our GRPO reranker log.",
      timestamp: hoursAgo(19),
    },
    {
      messageId: "msg-202",
      sessionId: "sess-grpo-tuning",
      role: "assistant",
      content:
        "Across **4,800 retrieval trajectories** with group size `G=8`, holding **KL beta = 0.04** prevented policy collapse on multi-hop technical queries and delivered a **+11.4% top-5 recall gain** over raw cosine similarity.",
      timestamp: hoursAgo(18),
    },
  ],
  "sess-q4-design": [
    {
      messageId: "msg-301",
      sessionId: "sess-q4-design",
      role: "user",
      content: "What visual system direction did we lock for the Q4 redesign?",
      timestamp: daysAgo(3),
    },
    {
      messageId: "msg-302",
      sessionId: "sess-q4-design",
      role: "assistant",
      content:
        "We locked **Cobalt & Porcelain** (`#EEF1F6` / `#1D4FFF` / `#CCF44F`) as the light-first default alongside a dark ink-navy mode (`#070B14` / `#6285FF`), paired with mobile drag-to-dismiss inspection sheets.",
      timestamp: daysAgo(3),
    },
  ],
};

export const INITIAL_MOCK_REMINDERS: Reminder[] = [
  {
    reminderId: "rem-1",
    message:
      "3 architectural memories have decayed below 35% retention and are approaching cold storage.",
    memories: [
      {
        bucketId: "mem-9",
        canonical: "Shadow eval rollout gate",
        strength: 0.24,
        importance: 8,
        daysSinceAccess: 16,
      },
      {
        bucketId: "mem-11",
        canonical: "Amazon Nova Pro default model",
        strength: 0.31,
        importance: 8,
        daysSinceAccess: 13,
      },
      {
        bucketId: "mem-12",
        canonical: "Regional leaseholder pinning",
        strength: 0.19,
        importance: 7,
        daysSinceAccess: 18,
      },
    ],
    dismissed: false,
    actionTaken: null,
    createdAt: hoursAgo(5),
  },
  {
    reminderId: "rem-2",
    message: "GRPO calibration benchmark hasn't been revisited in 9 days.",
    memories: [
      {
        bucketId: "mem-8",
        canonical: "KL beta 0.04 calibration",
        strength: 0.48,
        importance: 7,
        daysSinceAccess: 9,
      },
    ],
    dismissed: false,
    actionTaken: null,
    createdAt: daysAgo(1),
  },
];

export const INITIAL_MOCK_CONTRADICTIONS: Contradiction[] = [
  {
    contradictionId: "contra-1",
    existingBucketId: "mem-3",
    newInformation:
      "Draft benchmark tested 32-slot context injection for long architecture audits.",
    conflictDescription:
      "Conflicts with the locked 20-memory forgetting budget rule in architecture-notes.md.",
    resolved: false,
    createdAt: hoursAgo(12),
  },
];

export const INITIAL_MOCK_SETTINGS: Settings = {
  models: {
    available: [
      {
        key: "amazon.nova-pro-v1:0",
        displayName: "Amazon Nova Pro",
        provider: "Amazon Bedrock",
        maxTokens: 32000,
      },
      {
        key: "amazon.nova-lite-v1:0",
        displayName: "Amazon Nova Lite",
        provider: "Amazon Bedrock",
        maxTokens: 16000,
      },
      {
        key: "anthropic.claude-3-5-sonnet-20241022-v2:0",
        displayName: "Claude 3.5 Sonnet",
        provider: "Anthropic (Bedrock)",
        maxTokens: 64000,
      },
    ],
    default: "amazon.nova-pro-v1:0",
  },
  memory: {
    maxContextMemories: 20,
    chunkTargetMin: 350,
    chunkTargetMax: 650,
  },
  decay: {
    defaultRate: 0.045,
    highImportanceRate: 0.02,
    lowImportanceRate: 0.08,
    strongThreshold: 0.7,
    fadingThreshold: 0.4,
    criticalThreshold: 0.1,
    forgottenThreshold: 0.05,
  },
  scorer: {
    semanticWeight: 0.55,
    strengthWeight: 0.25,
    recencyWeight: 0.2,
  },
  reminders: {
    checkIntervalHours: 12,
    minImportance: 6,
  },
  currentStats: {
    activeBuckets: 13,
    forgottenBuckets: 2,
    averageStrength: 0.54,
  },
};

export const MOCK_HEALTH: HealthResponse = {
  status: "healthy",
  version: "1.4.0-preview",
  uptime: 84210,
  timestamp: new Date().toISOString(),
  environment: "dev-preview",
};

export function toExportBuckets(memories: MockMemoryRecord[]): CortexExportBucket[] {
  return memories.map((m) => ({
    bucketId: m.bucketId,
    canonical: m.canonical,
    strength: m.strength,
    category: m.category,
    importance: m.importance,
    conceptType: m.conceptType,
    lastAccessed: m.lastAccessed,
    accessCount: m.accessCount,
    decayRate: m.decayRate,
    createdAt: m.createdAt,
  }));
}

export function toExportRelationships(
  memories: MockMemoryRecord[]
): CortexExportRelationship[] {
  const seen = new Set<string>();
  const list: CortexExportRelationship[] = [];
  for (const m of memories) {
    for (const rel of m.relationships) {
      const sourceBucket =
        rel.direction === "outgoing" ? m.bucketId : rel.connectedBucketId;
      const targetBucket =
        rel.direction === "outgoing" ? rel.connectedBucketId : m.bucketId;
      const key = `${sourceBucket}|${targetBucket}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        relationshipId: rel.relationshipId,
        sourceBucket,
        targetBucket,
        relationType: rel.relationType,
        confidence: rel.confidence,
      });
    }
  }
  return list;
}

export function toMemoryDetail(
  memory: MockMemoryRecord
): MemoryDetailResponse {
  return {
    bucket: {
      bucketId: memory.bucketId,
      canonical: memory.canonical,
      strength: memory.strength,
      category: memory.category,
      importance: memory.importance,
      conceptType: memory.conceptType,
      lastAccessed: memory.lastAccessed,
      accessCount: memory.accessCount,
      daysSinceAccess: memory.daysSinceAccess,
      createdAt: memory.createdAt,
    },
    items: memory.items,
    relationships: memory.relationships,
    decayCurve: memory.decayCurve,
  };
}

export function toDocumentMemories(
  doc: MockDocumentRecord,
  memories: MockMemoryRecord[]
): DocumentMemoryRef[] {
  const ids = new Set(doc.memoryIds);
  return memories
    .filter((m) => ids.has(m.bucketId) || m.documentId === doc.documentId)
    .map((m) => ({
      bucketId: m.bucketId,
      canonical: m.canonical,
      conceptType: m.conceptType,
      importance: m.importance,
      strength: m.strength,
    }));
}

export function buildInjectedMemories(
  memories: MockMemoryRecord[],
  docs: MockDocumentRecord[],
  query: string
): InjectedMemory[] {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  const docById = new Map(docs.map((d) => [d.documentId, d.filename]));

  const scored = memories
    .filter((m) => m.strength >= 0.1)
    .map((m) => {
      const text = `${m.canonical} ${m.items[0]?.definition ?? ""}`.toLowerCase();
      const hits = terms.reduce((acc, term) => (text.includes(term) ? acc + 1 : acc), 0);
      const relevanceScore = Math.min(
        0.98,
        0.42 + hits * 0.14 + m.strength * 0.25 + m.importance * 0.015
      );
      return { memory: m, relevanceScore };
    })
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .slice(0, 5);

  return scored.map(({ memory, relevanceScore }, idx) => ({
    bucketId: memory.bucketId,
    label: memory.canonical,
    definition: memory.items[0]?.definition ?? memory.canonical,
    conceptType: memory.conceptType,
    relevanceScore: Number(relevanceScore.toFixed(3)),
    strength: memory.strength,
    source: memory.items[0]?.source ?? "workspace",
    rank: idx + 1,
    documentId: memory.documentId,
    documentFilename: memory.documentId ? docById.get(memory.documentId) ?? null : null,
    connectionConfidence: 0.84,
    connectedToCurrentDocument: Boolean(memory.documentId),
  }));
}

export function computeExportStats(
  memories: MockMemoryRecord[],
  docs: MockDocumentRecord[],
  sessions: Session[],
  histories: Record<string, ChatMessage[]>
): ExportStatsResponse {
  const totalBytes = docs.reduce((sum, d) => sum + d.sizeBytes, 0);
  const totalMessages = Object.values(histories).reduce(
    (sum, list) => sum + list.length,
    0
  );
  const relationships = toExportRelationships(memories);

  return {
    exportable: {
      buckets: memories.length,
      relationships: relationships.length,
      messages: totalMessages,
      sessions: sessions.length,
      documents: docs.length,
      embeddings: memories.length + docs.reduce((s, d) => s + d.chunks.length, 0),
    },
    storage: {
      totalSizeBytes: totalBytes,
      totalSizeMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
      objectCount: docs.length,
    },
  };
}
