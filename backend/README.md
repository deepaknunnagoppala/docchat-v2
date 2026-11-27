# DocChat AI v2 - Backend

FastAPI backend for DocChat AI v2 with RAG pipeline, Qdrant vector search, and multi-provider LLM support.

## Quick Start

### Prerequisites
- Python 3.11+
- PostgreSQL 15+
- Redis 7+
- Qdrant 1.10+
- MinIO (or S3-compatible storage)

### Installation

```bash
# Create virtual environment
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows

# Install dependencies
pip install -e ".[dev]"

# Copy environment file
cp .env.example .env
# Edit .env with your configuration

# Run database migrations
alembic upgrade head

# Start development server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Docker Development

```bash
# From project root
docker-compose -f deploy/docker-compose.yml up -d
```

## Project Structure

```
backend/
├── app/
│   ├── api/v1/           # API endpoints
│   │   ├── auth.py       # Authentication
│   │   ├── documents.py  # Document management
│   │   ├── conversations.py
│   │   ├── chat.py       # Streaming chat
│   │   ├── search.py     # Search/debug
│   │   └── health.py
│   ├── core/             # Core configuration
│   │   ├── config.py     # Pydantic Settings
│   │   ├── security.py   # JWT, passwords, API keys
│   │   └── logging.py    # Structured logging
│   ├── db/               # Database
│   │   └── session.py    # SQLAlchemy async session
│   ├── models/           # SQLAlchemy models
│   │   ├── user.py
│   │   └── document.py
│   ├── schemas/          # Pydantic schemas
│   │   ├── auth.py
│   │   └── document.py
│   ├── services/         # Business logic
│   │   ├── embeddings.py     # Embedding generation
│   │   ├── reranker.py       # Cross-encoder reranking
│   │   ├── vector_store.py   # Qdrant operations
│   │   ├── retrieval.py      # Hybrid search + rerank
│   │   ├── llm.py            # LLM providers + streaming
│   │   ├── ingestion.py      # PDF processing pipeline
│   │   └── storage.py        # MinIO/S3 file storage
│   └── main.py           # FastAPI app factory
├── alembic/              # Database migrations
├── tests/                # Test suite
├── pyproject.toml        # Dependencies
├── Dockerfile            # Multi-stage build
├── .env.example          # Environment template
└── README.md
```

## API Endpoints

### Authentication
- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/login` - Login (returns JWT tokens)
- `POST /api/v1/auth/refresh` - Refresh access token
- `GET /api/v1/auth/me` - Get current user
- `PATCH /api/v1/auth/me` - Update profile
- `POST /api/v1/auth/api-keys` - Create API key
- `GET /api/v1/auth/api-keys` - List API keys
- `DELETE /api/v1/auth/api-keys/{key_id}` - Delete API key

### Documents
- `POST /api/v1/documents/upload` - Upload PDF (auto-indexes)
- `GET /api/v1/documents` - List documents (paginated)
- `GET /api/v1/documents/{doc_id}` - Get document details
- `PATCH /api/v1/documents/{doc_id}` - Update metadata
- `DELETE /api/v1/documents/{doc_id}` - Delete document
- `POST /api/v1/documents/{doc_id}/reindex` - Re-process document
- `GET /api/v1/documents/{doc_id}/download` - Get presigned download URL

### Conversations
- `POST /api/v1/conversations` - Create conversation
- `GET /api/v1/conversations` - List conversations
- `GET /api/v1/conversations/{conv_id}` - Get conversation
- `PATCH /api/v1/conversations/{conv_id}` - Update conversation
- `DELETE /api/v1/conversations/{conv_id}` - Delete conversation
- `GET /api/v1/conversations/{conv_id}/messages` - List messages

### Chat
- `POST /api/v1/chat` - Non-streaming chat
- `POST /api/v1/chat/stream` - Streaming chat (SSE)

### Search (Debug)
- `POST /api/v1/search` - Direct retrieval test
- `GET /api/v1/search/debug/vector-store` - Vector store info
- `POST /api/v1/search/debug/embedding` - Test embeddings

### Health
- `GET /health` - Basic health
- `GET /health/ready` - Readiness (checks all deps)
- `GET /health/live` - Liveness

## Configuration

All configuration via environment variables (see `.env.example`).

Key settings:
- `LLM_PROVIDER`: `groq` (fast), `openai`, `anthropic`, `ollama` (local)
- `EMBEDDING_MODEL`: Default `all-MiniLM-L6-v2` (384-dim)
- `RERANKER_MODEL`: Default `cross-encoder/ms-marco-MiniLM-L-6-v2`
- `QDRANT_URL`: Vector database endpoint
- `DATABASE_URL`: PostgreSQL async connection string

## Retrieval Pipeline

```
Query → Dense Embedding → Qdrant Search (top 50)
                    ↓
            Cross-Encoder Rerank (top 8)
                    ↓
            Context Building → LLM Streaming
```

## Development

### Running Tests
```bash
pytest -v
```

### Linting
```bash
ruff check .
ruff format .
mypy .
```

### Database Migrations
```bash
# Create new migration
alembic revision --autogenerate -m "description"

# Apply migrations
alembic upgrade head

# Rollback
alembic downgrade -1
```

## Deployment

See `../deploy/` for Docker Compose and Kubernetes manifests.

### Production Checklist
- [ ] Set `ENVIRONMENT=production`
- [ ] Use strong `JWT_SECRET_KEY`
- [ ] Configure `LOG_FORMAT=json`
- [ ] Set up TLS/SSL (nginx)
- [ ] Configure Sentry DSN
- [ ] Set up Prometheus/Grafana monitoring
- [ ] Configure backup for PostgreSQL
- [ ] Set up Qdrant cluster for HA