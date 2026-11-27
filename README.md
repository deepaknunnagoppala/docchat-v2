<div align="center">
  <h1>📚 DocChat AI v2</h1>
  <p><strong>Production-ready RAG platform for chatting with PDF documents</strong></p>
  
  <p>
    <a href="#quick-start"><strong>Quick Start</strong></a> •
    <a href="#features"><strong>Features</strong></a> •
    <a href="#architecture"><strong>Architecture</strong></a> •
    <a href="#deployment"><strong>Deployment</strong></a> •
    <a href="#documentation"><strong>Documentation</strong></a> •
    <a href="#contributing"><strong>Contributing</strong></a>
  </p>
  
  <p>
    <img src="https://img.shields.io/badge/version-0.1.0-blue" alt="Version" />
    <img src="https://img.shields.io/badge/python-3.11+-blue" alt="Python" />
    <img src="https://img.shields.io/badge/node-20+-green" alt="Node" />
    <img src="https://img.shields.io/badge/license-MIT-green" alt="License" />
    <img src="https://img.shields.io/badge/docker-ready-blue" alt="Docker" />
    <img src="https://img.shields.io/badge/kubernetes-ready-blue" alt="Kubernetes" />
  </p>
</div>

---

## Quick Start

### Prerequisites
- Docker & Docker Compose v2+
- (Optional) Groq API key for LLM - get one at [console.groq.com](https://console.groq.com)

### Start in 30 seconds

```bash
# 1. Clone and enter
git clone https://github.com/docchat-ai/docchat.git
cd docchat/docchat-v2

# 2. Configure (add your GROQ_API_KEY)
cp backend/.env.example backend/.env
# Edit backend/.env and add GROQ_API_KEY=gsk_xxx

# 3. Launch all services
docker-compose -f deploy/docker-compose.yml up -d

# 4. Open in browser
# Frontend: http://localhost:5173
# API Docs: http://localhost:8000/docs
```

### What you get
- 📄 Upload PDFs and chat with them instantly
- 🔍 Hybrid search (semantic + keyword) with cross-encoder reranking
- ⚡ Streaming responses with inline citations
- 📱 Beautiful React UI with dark mode, PDF viewer, and document management
- 🔐 JWT authentication with API keys for programmatic access
- 📊 Prometheus metrics and health endpoints

---

## Features

| Category | Features |
|----------|----------|
| **Document Processing** | PDF text extraction (pdfplumber + pypdf), smart chunking (800/150), page tracking, metadata extraction |
| **Retrieval** | Dense embeddings (MiniLM-L6-v2), BM25 sparse vectors, Reciprocal Rank Fusion, cross-encoder reranking (ms-marco) |
| **LLM Integration** | Multi-provider: Groq (default), OpenAI, Anthropic, Ollama (local) |
| **Chat** | Streaming SSE responses, conversation history, multi-document filtering, markdown rendering |
| **PDF Viewer** | Page navigation, zoom/rotate, text search, citation page jumps |
| **Auth** | JWT + refresh tokens, httpOnly cookies, API key management |
| **Storage** | MinIO/S3 for documents, Qdrant for vectors, PostgreSQL for metadata |
| **Observability** | Structured JSON logging, Prometheus metrics, OpenTelemetry traces, health checks |
| **Deployment** | Docker Compose (dev), Kubernetes (prod), GitHub Actions CI/CD |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           DOCCHAT AI v2                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ┌──────────────┐     ┌────────────────────────────────────────────┐   │
│  │   React 18   │────▶│            FastAPI Backend                 │   │
│  │   + Vite     │     │  ┌──────────────────────────────────────┐  │   │
│  │   + Tailwind │     │  │         RAG Pipeline                 │  │   │
│  └──────────────┘     │  │  Ingest → Chunk → Embed → Index      │  │   │
│                       │  │  Query → Hybrid Search → Rerank      │  │   │
│                       │  │  Context → LLM Stream → Citations    │  │   │
│                       │  └──────────────────────────────────────┘  │   │
│                       └──────────────────┬─────────────────────────┘   │
│                                          │                              │
│        ┌───────────────┬─────────────────┼─────────────────┐          │
│        ▼               ▼                 ▼                 ▼          │
│  ┌──────────┐   ┌──────────┐     ┌──────────┐        ┌──────────┐   │
│  │PostgreSQL│   │  Qdrant  │     │   Redis  │        │  MinIO   │   │
│  │(Metadata)│   │(Vectors) │     │ (Cache/  │        │ (Files)  │   │
│  │          │   │          │     │  Queue)  │        │          │   │
│  └──────────┘   └──────────┘     └──────────┘        └──────────┘   │
│                                                                         │
│        ┌──────────────────────────────────────────────────────────┐   │
│        │                    LLM Providers                          │   │
│        │  Groq • OpenAI • Anthropic • Ollama (local)              │   │
│        └──────────────────────────────────────────────────────────┘   │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, TanStack Query, Zustand, Radix UI |
| **Backend** | FastAPI, SQLAlchemy 2.0 (async), Pydantic v2, Alembic |
| **Vector DB** | Qdrant (per-user collections, payload indexing, hybrid search) |
| **Embeddings** | sentence-transformers/all-MiniLM-L6-v2 (384-dim) |
| **Reranker** | cross-encoder/ms-marco-MiniLM-L-6-v2 |
| **LLM** | Groq (default), OpenAI, Anthropic, Ollama |
| **Database** | PostgreSQL 16 (asyncpg) |
| **Cache/Queue** | Redis 7 + ARQ |
| **Storage** | MinIO (S3-compatible) |
| **Observability** | structlog, Prometheus, OpenTelemetry |
| **Deployment** | Docker, Kubernetes (Kustomize), Nginx |

---

## Deployment

### Development (Docker Compose)

```bash
# Start all services
docker-compose -f deploy/docker-compose.yml up -d

# View logs
docker-compose -f deploy/docker-compose.yml logs -f backend

# Stop
docker-compose -f deploy/docker-compose.yml down
```

### Production (Docker Compose)

```bash
# 1. Configure production env
cp deploy/.env.prod.example deploy/.env.prod
# Edit with secure passwords and API keys

# 2. Start infrastructure
docker-compose -f deploy/docker-compose.prod.yml up -d postgres redis qdrant minio

# 3. Run migrations
docker-compose -f deploy/docker-compose.prod.yml run --rm backend alembic upgrade head

# 4. Start app services
docker-compose -f deploy/docker-compose.prod.yml up -d backend worker frontend nginx

# 5. Setup SSL (first time)
docker-compose -f deploy/docker-compose.prod.yml --profile ssl run --rm certbot certonly --webroot -w /var/www/certbot -d your-domain.com
```

### Kubernetes (Recommended for Production)

```bash
# Install Kustomize
# Apply base + overlay
kubectl apply -k k8s/overlays/prod

# Check status
kubectl -n docchat get pods
kubectl -n docchat get ingress
```

See [deployment guide](deploy/README.md) for complete details.

---

## Documentation

| Document | Description |
|----------|-------------|
| [Architecture](ARCHITECTURE.md) | Detailed architecture decision record |
| [Backend README](backend/README.md) | Backend setup, API docs, development |
| [Frontend README](frontend/README.md) | Frontend setup, components, development |
| [Deployment Guide](deploy/README.md) | Docker Compose, Kubernetes, monitoring |
| [Operations Runbook](runbook.md) | Troubleshooting, backups, alerts, security |
| [Contributing Guide](CONTRIBUTING.md) | Development workflow, standards, PR process |
| [Changelog](CHANGELOG.md) | Version history and upgrade guide |

---

## API Overview

### Authentication
```
POST   /api/v1/auth/register     # Register new user
POST   /api/v1/auth/login        # Login (returns JWT tokens)
POST   /api/v1/auth/refresh      # Refresh access token
GET    /api/v1/auth/me           # Get current user
POST   /api/v1/auth/api-keys     # Create API key
GET    /api/v1/auth/api-keys     # List API keys
```

### Documents
```
POST   /api/v1/documents/upload      # Upload PDF (auto-indexes)
GET    /api/v1/documents             # List documents (paginated)
GET    /api/v1/documents/{id}        # Get document details
PATCH  /api/v1/documents/{id}        # Update metadata
DELETE /api/v1/documents/{id}        # Delete document
POST   /api/v1/documents/{id}/reindex # Re-process document
GET    /api/v1/documents/{id}/download # Presigned download URL
```

### Conversations
```
POST   /api/v1/conversations              # Create conversation
GET    /api/v1/conversations              # List conversations
GET    /api/v1/conversations/{id}         # Get conversation
PATCH  /api/v1/conversations/{id}         # Update conversation
DELETE /api/v1/conversations/{id}         # Delete conversation
GET    /api/v1/conversations/{id}/messages # List messages
```

### Chat
```
POST   /api/v1/chat                # Non-streaming chat
POST   /api/v1/chat/stream         # Streaming chat (SSE)
```

### Search & Health
```
POST   /api/v1/search                      # Direct retrieval test
GET    /api/v1/health                      # Basic health
GET    /api/v1/health/ready                # Readiness (all deps)
GET    /api/v1/health/live                 # Liveness
```

See [API docs](http://localhost:8000/docs) for full schemas.

---

## Configuration

### Backend Environment Variables

```bash
# Required
JWT_SECRET_KEY=your-32-char-secret
GROQ_API_KEY=gsk_xxx  # or OPENAI_API_KEY, ANTHROPIC_API_KEY

# Database
DATABASE_URL=postgresql+asyncpg://user:pass@host:5432/docchat

# Vector DB
QDRANT_URL=http://qdrant:6333

# Storage
MINIO_ENDPOINT=http://minio:9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=docchat-documents

# LLM (choose one provider)
LLM_PROVIDER=groq
GROQ_API_KEY=gsk_xxx
GROQ_MODEL=openai/gpt-oss-120b

# Embeddings
EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2
EMBEDDING_DIMENSION=384
```

### Frontend Environment Variables

```bash
VITE_API_URL=http://localhost:8000/api/v1
```

---

## Monitoring

### Key Metrics

| Metric | Description | Target |
|--------|-------------|--------|
| `http_request_duration_seconds` | P95 request latency | < 2s |
| `rag_retrieval_duration_seconds` | Vector search time | < 500ms |
| `rag_rerank_duration_seconds` | Cross-encoder time | < 300ms |
| `llm_stream_first_token_latency_seconds` | Time to first token | < 1s |
| `llm_stream_tokens_per_second` | Generation speed | > 30 tok/s |
| `ingestion_job_duration_seconds` | PDF processing time | < 30s/page |

### Health Checks

```bash
# All services
curl http://localhost:8000/health/ready

# Individual
curl http://localhost:8000/health      # Basic
curl http://localhost:8000/health/live # Liveness
```

### Prometheus Scraping

```yaml
# prometheus.yml
scrape_configs:
  - job_name: 'docchat-backend'
    static_configs:
      - targets: ['backend:8000']
    metrics_path: '/metrics'
```

---

## Contributing

We welcome contributions! Please read our [Contributing Guide](CONTRIBUTING.md) for:

- Development setup
- Code standards (Ruff, mypy, Prettier, ESLint)
- Git workflow and commit conventions
- Testing requirements
- Pull request process

### Quick Commands

```bash
# Backend
cd backend
ruff check .        # Lint
ruff format .       # Format
mypy .              # Type check
pytest              # Tests

# Frontend
cd frontend
pnpm lint           # Lint
pnpm format         # Format
pnpm typecheck      # Type check
pnpm test           # Tests
```

---

## License

MIT License - see [LICENSE](LICENSE) for details.

---

## Support

- **Documentation**: https://docchat.ai/docs
- **Issues**: https://github.com/docchat-ai/docchat/issues
- **Discussions**: https://github.com/docchat-ai/docchat/discussions
- **Security**: security@docchat.ai
- **Slack**: #docchat-support

---

<div align="center">
  <p>Built with ❤️ by the DocChat AI Team</p>
  <p><a href="#top">Back to top</a></p>
</div>