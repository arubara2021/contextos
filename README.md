# ContextOS

A persistent, decaying memory layer for AI assistants. Documents and conversations are distilled once into structured concepts, stored as a knowledge graph in CockroachDB, and retrieved at chat time through vector, lexical, and graph search with strength-based forgetting.

![System architecture](docs/assets/architecture.svg)

![License](https://img.shields.io/badge/License-MIT-blue.svg)
![Node](https://img.shields.io/badge/Node-%3E%3D20-339933?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![CockroachDB](https://img.shields.io/badge/CockroachDB-relational%20%2B%20vector-4E7FFF)
![Runtime](https://img.shields.io/badge/Runtime-Vercel%20%2B%20GitHub%20Actions-black?logo=vercel&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-Jest-99424F?logo=jest&logoColor=white)

## The problem

LLM conversations start from zero every session. Chunk-based RAG stores raw text, retrieves by similarity alone, and treats everything as equally relevant forever. ContextOS instead extracts named concepts with definitions, types, importance, and relationships, then lets each memory age: strength decays on an importance-based curve, access reinforces it, and a bounded budget decides what reaches the model.

## System flow

1. **Ingest.** Uploads land in `uploaded_files`, queue in `processing_jobs`, and a GitHub Actions worker parses, sections, extracts concepts, embeds them, and writes buckets, items, embeddings, and relationship edges.
2. **Store.** One CockroachDB cluster serves as relational store, vector store (`VECTOR(1024)` with a native vector index), and graph store.
3. **Retrieve.** Each chat message runs query analysis, then vector + ILIKE lexical + single-hop graph expansion, scored by semantic match, strength, recency, and connectivity, filtered by an injection suppression gate and a forgetting budget of at most 20 memories.
4. **Age.** A decay scan recomputes strength, reminders surface critical memories, and injected memories are reinforced on use.

Live runtime: Vercel (React SPA plus one Express serverless function), GitHub Actions worker on a 5-minute cron with upload-triggered dispatch, CockroachDB. Multi-provider LLM routing covers Google, Groq, SambaNova, Mistral, NVIDIA, Bedrock, and Ollama with cooldown-based fallback.

## Quickstart

Prerequisites: Node 20+, a reachable CockroachDB instance, and at least one provider key.

```bash
git clone <your-repo-url> && cd contextos

# 1. Environment
cp .env.example .env
# Required: COCKROACH_CONNECTION_STRING, JWT_SECRET (32+ chars),
# and one of GOOGLE_API_KEY / GROQ_API_KEY / SAMBANOVA_API_KEY /
# MISTRAL_API_KEY / NVIDIA_API_KEY / AWS_ACCESS_KEY_ID + AWS_SECRET_ACCESS_KEY

# 2. Install (root, backend, frontend each have their own manifest)
npm install
(cd backend && npm install)
(cd frontend && npm install)

# 3. Schema, demo user, seed graph
npm run db:setup

# 4. Run backend :3001 and frontend :3000 together
npm run dev
```

Useful commands:

```bash
npm run typecheck:backend      # tsc --noEmit over backend
npm run typecheck:frontend     # tsc --noEmit over frontend
cd backend && npm test         # jest suite
cd backend && npm run worker:once   # drain the document queue manually
```

## Repository layout

```
backend/
  api/             Express routes, Vercel entry, cron handlers
  agent/           provider adapters, model router, prompt builder
  ingestion/       parsers, sectioning, extraction, embedding, correlation
  injection/       query analysis, retrieval, scoring, context assembly
  memory/          decay, strength tracking, forgetting budget, reminders
  storage/         CockroachDB stores, S3 client
  auth/            JWT middleware, tokens, password hashing
  scripts/         schema init, seeds, manual decay scan
  infrastructure/  SAM template and Lambda handlers (alternate stack, not deployed)
frontend/          React 18 + Vite SPA (Cortex graph, Dive chat, Archive, Settings)
docs/              engineering reference, linked below
.github/workflows/ worker.yml, document queue drain
```

## Documentation

| Document | Covers |
| --- | --- |
| [architecture.md](docs/architecture.md) | Deployment topology, runtime mechanics, component map |
| [data-model.md](docs/data-model.md) | Every table, index, dedup key, relationship dual representation |
| [memory-model.md](docs/memory-model.md) | Decay math, reinforcement, tiers, budget, reminders, contradictions |
| [ingestion.md](docs/ingestion.md) | Upload to stored concept: parsing, extraction, embedding, correlation |
| [retrieval.md](docs/retrieval.md) | Query analysis, three searches, scoring, assembly, prompt injection |
| [ai-providers.md](docs/ai-providers.md) | Provider adapters, routing, cooldown, retry, rate-limit handling |
| [api.md](docs/api.md) | Every endpoint, payload, validation rule, status code |
| [operations.md](docs/operations.md) | Vercel config, worker workflow, crons, SAM stack, env reference, testing |
| [security.md](docs/security.md) | Auth, authorization boundaries, secrets, isolation, gaps |
| [status-and-limitations.md](docs/status-and-limitations.md) | Implemented vs partial vs dead code, bottlenecks, defect register |
| [assets/architecture.svg](docs/assets/architecture.svg) | Deployment and data-flow diagram |
| [assets/pipeline.svg](docs/assets/pipeline.svg) | End-to-end pipeline diagram |

## Scope notes

- Forgotten memories are filtered at read time. There is no cold-storage tier and no reactivation path.
- The AWS SAM and Lambda stack in `backend/infrastructure` is an alternate template, not the deployed path.
- PDF parsing uses `pdf-parse`; the pdfjs layout pipeline in the parser is present but unreached.
- Decay and reminder cron scheduling is configured outside this repository.

The complete defect, drift, and dead-code register lives in [status-and-limitations.md](docs/status-and-limitations.md).

## License

MIT