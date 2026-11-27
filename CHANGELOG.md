# Changelog

All notable changes to DocChat AI v2 will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-11-24

### Added
- **Agentic RAG Pipeline**: New `AgenticRetrievalService` with tool calling for table extraction, web search, and code execution
- **Multi-modal Support**: Image extraction from PDFs with vision LLM analysis (GPT-4V / Claude 3.5)
- **Collaborative Workspaces**: Team-based document sharing with role-based access control
- **Advanced Analytics Dashboard**: Usage metrics, cost tracking, and query performance insights
- **Export Features**: Conversation export to PDF, Markdown, and JSON formats

### Changed
- **Retrieval Engine**: Upgraded to Qdrant 1.13 with native hybrid search (no external BM25 needed)
- **Embedding Models**: Added support for `intfloat/e5-large-v2` (1024-dim) and `BAAI/bge-large-en-v1.5`
- **LLM Providers**: Added Anthropic Claude 3.5 Sonnet v2 and Google Gemini 1.5 Pro
- **Frontend**: Complete redesign with Radix UI primitives, improved accessibility (WCAG 2.1 AA)
- **Workers**: Migrated from ARQ to Celery + Redis for better monitoring and scaling

### Fixed
- Streaming chat timeout issues with nginx proxy buffering
- Memory leak in long-running ingestion workers
- Citation link handling for multi-page sources
- OAuth2/OIDC integration for enterprise SSO

### Security
- Updated all dependencies to latest secure versions
- Added CSP headers and enhanced rate limiting
- Implemented secret rotation automation

---

## [0.1.2] - 2026-11-20

### Added
- **KEDA Autoscaling**: Queue-based autoscaling for background workers
- **Prometheus Metrics**: Comprehensive `/metrics` endpoint with RAG-specific metrics
- **Grafana Dashboards**: Pre-built dashboards for monitoring
- **Kubernetes Manifests**: Complete K8s deployment with Kustomize overlays (dev/staging/prod)
- **Certbot Integration**: Automated Let's Encrypt SSL certificates

### Changed
- **Worker Architecture**: ARQ-based background jobs with proper retry logic
- **Docker Images**: Multi-stage builds with distroless runtime for security
- **Nginx Config**: Production-grade rate limiting, security headers, and SSL termination

### Fixed
- Token refresh race condition in concurrent requests
- PDF viewer memory leak with large documents
- Document re-indexing status race condition

---

## [0.1.1] - 2026-11-19

### Added
- **Cross-Encoder Reranking**: `cross-encoder/ms-marco-MiniLM-L-6-v2` for improved retrieval precision
- **Hybrid Search**: BM25 + dense vector fusion with Reciprocal Rank Fusion (RRF)
- **Multi-document Conversations**: Filter by document IDs per message
- **API Key Management**: Programmatic access with scoped keys
- **Debug Endpoints**: `/search`, `/health/ready`, `/health/live`

### Changed
- **Embedding Model**: Default to `sentence-transformers/all-MiniLM-L6-v2` (384-dim)
- **Chunking Strategy**: RecursiveCharacterTextSplitter (800/150) with page tracking
- **Streaming Protocol**: Server-Sent Events (SSE) with structured chunks

### Fixed
- CORS configuration for cookie-based auth
- MinIO presigned URL expiration handling
- Alembic migration ordering for new tables

---

## [0.1.0] - 2026-11-18

### Added
- **Core RAG Pipeline**: PDF ingestion → chunking → embeddings → Qdrant → retrieval → LLM
- **Document Management**: Upload, list, delete, re-index, download
- **Conversations**: Multi-turn chat with history, document filtering
- **Streaming Chat**: SSE-based token streaming with inline citations
- **Authentication**: JWT + refresh tokens, httpOnly cookies, API keys
- **PDF Viewer**: Page navigation, zoom, rotation, text search
- **Settings**: Profile, theme (light/dark/system), API keys
- **Docker Compose**: Full local development stack
- **Frontend**: React 18 + TypeScript + Tailwind + Vite

### Technical Details
- **Backend**: FastAPI, SQLAlchemy 2.0 async, Pydantic v2, structlog
- **Vector DB**: Qdrant with per-user collections, payload indexing
- **Embeddings**: SentenceTransformers (MiniLM-L6-v2)
- **Reranking**: CrossEncoder (ms-marco-MiniLM-L-6-v2)
- **LLM**: Multi-provider (Groq, OpenAI, Anthropic, Ollama)
- **Storage**: MinIO/S3 with presigned URLs
- **Queue**: ARQ + Redis for background processing

---

## Upgrade Guide

### 0.1.x → 0.2.0

1. **Database Migration**:
   ```bash
   alembic upgrade head  # New tables: workspaces, members, analytics
   ```

2. **Config Changes**:
   - `LLM_PROVIDER` now supports `gemini`
   - New env vars: `VISION_MODEL`, `ENABLE_WEB_SEARCH`, `ENABLE_CODE_EXEC`
   - `WORKER_QUEUE_BACKEND` changed from `arq` to `celery`

3. **Breaking Changes**:
   - Worker command changed: `celery -A app.worker.celery_app worker`
   - API response format for `/chat/stream` includes new `tool_calls` type
   - WebSocket endpoint added for real-time collaboration

4. **Frontend**:
   - New dependency: `@radix-ui/react-*` primitives
   - Tailwind config updated for new design system

---

## Migration Notes

### PostgreSQL Schema Versions

| Version | Migration | Description |
|---------|-----------|-------------|
| 0.1.0 | `20261118_initial_schema` | Core tables |
| 0.1.1 | `20261119_add_reranker_config` | Reranker config columns |
| 0.1.2 | `20261120_add_worker_config` | Worker/queue tables |
| 0.2.0 | `20261124_add_workspaces` | Workspaces, members, analytics |

### Qdrant Collection Schema Changes

| Version | Changes |
|---------|---------|
| 0.1.0 | Basic dense + sparse vectors |
| 0.1.1 | Added payload indexes for filtering |
| 0.2.0 | Added `workspace_id`, `image_refs` fields |

---

## Deprecation Schedule

| Feature | Deprecated In | Removed In | Replacement |
|---------|---------------|------------|-------------|
| ARQ workers | 0.2.0 | 0.3.0 | Celery + Redis |
| Single-user collections | 0.2.0 | 0.3.0 | Workspace-based collections |
| `GROQ_MODEL` env var | 0.2.0 | 0.3.0 | Model registry in config |
| Legacy auth cookies | 0.2.0 | 0.3.0 | JWT in Authorization header |

---

*For detailed release notes, see [GitHub Releases](https://github.com/docchat-ai/docchat/releases)*