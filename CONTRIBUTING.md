# Contributing to DocChat AI v2

Thank you for your interest in contributing! This document outlines the development workflow, coding standards, and contribution process.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Development Environment](#development-environment)
3. [Code Standards](#code-standards)
4. [Git Workflow](#git-workflow)
5. [Testing](#testing)
6. [Pull Request Process](#pull-request-process)
7. [Architecture Overview](#architecture-overview)
8. [Debugging Tips](#debugging-tips)

---

## Getting Started

### Prerequisites

- **Backend**: Python 3.11+, PostgreSQL 15+, Redis 7+, Qdrant 1.10+
- **Frontend**: Node.js 20+, pnpm 9+
- **Optional**: Docker, kubectl, helm (for K8s deployments)

### Quick Setup

```bash
# 1. Clone repo
git clone https://github.com/docchat-ai/docchat.git
cd docchat/docchat-v2

# 2. Backend setup
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env
# Edit .env with your API keys
alembic upgrade head

# 3. Frontend setup
cd ../frontend
pnpm install
cp .env.example .env

# 4. Start dev services (from project root)
docker-compose -f deploy/docker-compose.yml up -d postgres redis qdrant minio

# 5. Run dev servers (in separate terminals)
# Terminal 1 - Backend
cd backend && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2 - Frontend
cd frontend && pnpm dev
```

---

## Development Environment

### VS Code Configuration

Recommended extensions:
- Python (ms-python.python)
- Pylance (ms-python.vscode-pylance)
- TypeScript/JavaScript (built-in)
- ESLint (dbaeumer.vscode-eslint)
- Prettier (esbenp.prettier-vscode)
- Tailwind CSS IntelliSense (bradlc.vscode-tailwindcss)
- Docker (ms-azuretools.vscode-docker)
- Kubernetes (ms-kubernetes-tools.vscode-kubernetes-tools)

### Settings (`settings.json`)

```json
{
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit",
    "source.organizeImports": "explicit"
  },
  "python.linting.enabled": true,
  "python.linting.ruffEnabled": true,
  "python.formatting.provider": "ruff",
  "typescript.tsdk": "node_modules/typescript/lib"
}
```

### Debugging

**Backend (VS Code):**
```json
// launch.json
{
  "type": "python",
  "request": "launch",
  "name": "Debug FastAPI",
  "module": "uvicorn",
  "args": ["app.main:app", "--reload", "--port", "8000"],
  "jinja": true,
  "justMyCode": true
}
```

**Frontend (VS Code):**
```json
{
  "type": "chrome",
  "request": "launch",
  "name": "Debug React",
  "url": "http://localhost:5173",
  "webRoot": "${workspaceFolder}/frontend/src"
}
```

---

## Code Standards

### Backend (Python)

#### Style Guide
- **Formatter**: Ruff (replaces Black, isort, flake8)
- **Type checker**: mypy (strict mode)
- **Line length**: 100 characters
- **Imports**: Sorted automatically by Ruff

#### Key Patterns

```python
# Use type hints everywhere
from typing import Optional, List
from uuid import UUID

async def get_user(db: AsyncSession, user_id: UUID) -> Optional[User]:
    """Get user by ID.
    
    Args:
        db: Database session
        user_id: User UUID
        
    Returns:
        User if found, None otherwise
    """
    result = await db.execute(select(User).where(User.id == user_id))
    return result.scalar_one_or_none()

# Use structured logging
from app.core.logging import get_logger
logger = get_logger(__name__)

logger.info("Processing document", user_id=user_id, doc_id=doc_id, page_count=page_count)
```

#### Error Handling

```python
# Use specific exceptions
from fastapi import HTTPException, status

async def upload_document(file: UploadFile) -> Document:
    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files are allowed"
        )
    
    # Use try/except for external services
    try:
        result = await external_service.call()
    except ExternalServiceError as e:
        logger.error("External service failed", error=str(e))
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="External service unavailable"
        )
```

#### Async Best Practices

```python
# Use async for all I/O
async def process_batch(items: List[Item]) -> List[Result]:
    # Run CPU-bound work in thread pool
    loop = asyncio.get_event_loop()
    results = await asyncio.gather(*[
        loop.run_in_executor(None, cpu_intensive_task, item)
        for item in items
    ])
    return results

# Use semaphore for rate limiting
async def limited_process(items: List[Item], concurrency: int = 10):
    semaphore = asyncio.Semaphore(concurrency)
    
    async def process_one(item):
        async with semaphore:
            return await process_item(item)
    
    return await asyncio.gather(*[process_one(i) for i in items])
```

### Frontend (TypeScript/React)

#### Style Guide
- **Formatter**: Prettier (single quotes, trailing commas)
- **Linter**: ESLint with TypeScript rules
- **CSS**: Tailwind CSS utility classes
- **Components**: Functional components with hooks

#### Key Patterns

```tsx
// Use strict typing for props
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
}

// Forward refs for components
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', loading, disabled, children, ...props }, ref) => {
    // Implementation
  }
);
Button.displayName = 'Button';

// Custom hooks for logic
function useStreamingChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [streaming, setStreaming] = useState(false);
  
  const sendMessage = useCallback(async (content: string) => {
    // Implementation
  }, []);
  
  return { messages, streaming, sendMessage };
}

// Use React Query for server state
const { data, isLoading, error } = useQuery({
  queryKey: ['documents', page],
  queryFn: () => documentsApi.list({ page, page_size: 12 }),
  staleTime: 5 * 60 * 1000,
});
```

#### Component Structure

```
components/
├── ui/              # Primitive reusable components
│   ├── Button.tsx
│   ├── Input.tsx
│   ├── Card.tsx
│   └── index.ts
├── layout/          # Layout components
│   ├── Sidebar.tsx
│   ├── Header.tsx
│   └── Layout.tsx
├── document/        # Document-specific
│   ├── DocumentCard.tsx
│   ├── DocumentList.tsx
│   └── DocumentUpload.tsx
├── chat/            # Chat-specific
│   ├── ChatArea.tsx
│   ├── ChatMessage.tsx
│   └── ChatInput.tsx
└── pdf/             # PDF viewer
    └── PDFViewer.tsx
```

---

## Git Workflow

### Branch Strategy

```
main                 # Production-ready
├── develop          # Integration branch
├── feature/xxx      # New features
├── bugfix/xxx       # Bug fixes
├── hotfix/xxx       # Emergency production fixes
└── release/x.x.x    # Release preparation
```

### Commit Messages

Follow Conventional Commits:

```
feat(chat): add streaming response support
fix(auth): handle expired refresh token rotation
docs(api): update endpoint documentation
refactor(retrieval): extract hybrid search logic
test(ingestion): add unit tests for PDF chunking
ci(docker): optimize build layers
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `ci`, `perf`, `build`

### Pull Request Checklist

- [ ] Branch named correctly (`feature/`, `bugfix/`, `hotfix/`)
- [ ] Commits follow Conventional Commits
- [ ] All CI checks pass (lint, typecheck, tests)
- [ ] No `console.log` or debug code
- [ ] TypeScript strict mode passes (`pnpm typecheck`)
- [ ] Ruff formatting passes (`ruff format .`)
- [ ] mypy type checking passes (`mypy .`)
- [ ] Tests added/updated for new functionality
- [ ] Documentation updated if needed
- [ ] No breaking changes without discussion

---

## Testing

### Backend Tests

```bash
# Run all tests
pytest

# Run with coverage
pytest --cov=app --cov-report=html

# Run specific test file
pytest tests/test_ingestion.py -v

# Run with pattern
pytest -k "test_upload" -v
```

#### Test Structure

```
backend/tests/
├── unit/           # Pure function tests
│   ├── test_chunking.py
│   ├── test_embeddings.py
│   └── test_security.py
├── integration/    # DB/external service tests
│   ├── test_documents.py
│   ├── test_chat.py
│   └── test_auth.py
├── e2e/            # Full workflow tests
│   └── test_full_flow.py
├── conftest.py     # Shared fixtures
└── factories.py    # Test data factories
```

#### Example Test

```python
# tests/unit/test_chunking.py
import pytest
from app.services.ingestion import IngestionService

@pytest.fixture
def ingestion_service():
    return IngestionService()

def test_chunking_basic(ingestion_service):
    pages = [{"page": 1, "text": "Hello world. " * 100}]
    chunks = ingestion_service.chunk_pages(pages)
    
    assert len(chunks) > 0
    assert all("page_num" in c for c in chunks)
    assert all("chunk_index" in c for c in chunks)

@pytest.mark.asyncio
async def test_embedding_generation(ingestion_service):
    texts = ["test document", "another text"]
    embeddings = await ingestion_service.embeddings.encode_async(texts)
    
    assert embeddings.shape == (2, 384)
```

### Frontend Tests

```bash
# Run tests (when implemented)
pnpm test

# Run with UI
pnpm test -- --ui
```

---

## Pull Request Process

### Before Submitting

1. **Sync with base branch:**
   ```bash
   git fetch origin
   git rebase origin/main
   ```

2. **Run full validation:**
   ```bash
   # Backend
   cd backend
   ruff check .
   ruff format .
   mypy .
   pytest
   
   # Frontend
   cd frontend
   pnpm lint
   pnpm format
   pnpm typecheck
   pnpm test
   ```

3. **Update CHANGELOG.md** (if applicable)

### PR Template

```markdown
## Description
Brief summary of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update
- [ ] Refactor
- [ ] Performance improvement

## Testing
- [ ] Unit tests pass
- [ ] Integration tests pass
- [ ] Manual testing completed

## Screenshots (if UI)
[Add screenshots here]

## Checklist
- [ ] Code follows style guidelines
- [ ] Self-review completed
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] No breaking changes (or documented)
```

### Review Process

1. **Automated checks** (CI) must pass
2. **At least 1 approval** from maintainer
3. **No unresolved conversations**
4. **Squash and merge** to keep history clean

---

## Architecture Overview

### High-Level Flow

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Frontend  │────▶│   Backend   │────▶│  PostgreSQL │
│  (React)    │     │  (FastAPI)  │     │  (Metadata) │
└─────────────┘     └──────┬──────┘     └─────────────┘
                           │
              ┌────────────┼────────────┐
              ▼            ▼            ▼
         ┌─────────┐  ┌─────────┐  ┌─────────┐
         │  Qdrant │  │  Redis  │  │  MinIO  │
         │ (Vectors)│  │ (Cache) │  │ (Files) │
         └─────────┘  └─────────┘  └─────────┘
                           │
                           ▼
                    ┌─────────────┐
                    │   LLM API   │
                    │ (Groq/etc)  │
                    └─────────────┘
```

### Key Modules

| Module | Purpose |
|--------|---------|
| `app/services/ingestion.py` | PDF processing → chunks → embeddings → Qdrant |
| `app/services/retrieval.py` | Hybrid search → rerank → context building |
| `app/services/llm.py` | LLM provider abstraction + streaming |
| `app/services/vector_store.py` | Qdrant operations (CRUD, search) |
| `app/services/embeddings.py` | SentenceTransformer embeddings |
| `app/services/reranker.py` | Cross-encoder reranking |
| `app/services/storage.py` | MinIO/S3 file operations |
| `app/api/v1/chat.py` | Streaming chat endpoint (SSE) |

---

## Debugging Tips

### Backend

```bash
# View logs with request IDs
docker logs docchat-backend | jq '.request_id'

# Test specific endpoint
curl -X POST http://localhost:8000/api/v1/chat/stream \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"message":"test","stream":true}'

# Debug SQL queries
# Set LOG_LEVEL=DEBUG in .env

# Inspect Qdrant collection
curl http://localhost:6333/collections/user_xxx | jq

# Check Redis queue
redis-cli LLEN arq:queue:docchat:queue
redis-cli LRANGE arq:queue:docchat:queue 0 -1

# Profile embedding generation
python -c "
from app.services.embeddings import get_embedding_service
import time
s = get_embedding_service()
t = time.perf_counter()
emb = s.encode(['test'] * 100)
print(f'Time: {time.perf_counter() - t:.2f}s, Shape: {emb.shape}')
"
```

### Frontend

```bash
# Check network tab for SSE events
# Look for "data: {"type":"content","data":"..."}"

# React Query DevTools
# Install browser extension for cache inspection

# Check localStorage for auth state
localStorage.getItem('auth-storage')

# Debug CSS
# Tailwind classes visible in inspector
```

### Common Issues & Fixes

| Issue | Likely Cause | Fix |
|-------|--------------|-----|
| `ImportError` in backend | Missing dependency / venv not activated | `pip install -e ".[dev]"` |
| `Module not found` in frontend | Node modules stale | `rm -rf node_modules && pnpm install` |
| CORS errors | Frontend URL not in CORS_ORIGINS | Add `http://localhost:5173` to `.env` |
| Auth fails after deploy | JWT_SECRET_KEY mismatch | Ensure same secret in all services |
| PDF upload hangs | MinIO not ready / bucket missing | Wait for healthcheck, verify bucket |
| Chat streaming stops | Nginx buffering / timeout | Add `proxy_buffering off` and increase timeouts |
| Qdrant search slow | Not enough RAM for HNSW index | Increase memory limits |
| Worker not processing | Redis connection / ARQ config | Check worker logs, verify queue name |

---

## Getting Help

- **Documentation**: `docs/` folder and README files
- **Issues**: GitHub Issues for bugs/features
- **Discussions**: GitHub Discussions for questions
- **Security**: Email security@docchat.ai for vulnerabilities

---

*Last updated: 2026-11-20*