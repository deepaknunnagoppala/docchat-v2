"""Health check endpoints."""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text

from app.api.deps import get_db
from app.services.vector_store import get_vector_store
from app.services.embeddings import get_embedding_service
from app.core.config import get_settings

router = APIRouter(prefix="/health", tags=["health"])
settings = get_settings()


@router.get("")
async def health_check():
    """Basic health check."""
    return {
        "status": "healthy",
        "service": "docchat-backend",
        "version": settings.APP_VERSION,
    }


@router.get("/ready")
async def readiness_check(
    db: AsyncSession = Depends(get_db),
):
    """Readiness check - verifies all dependencies."""
    checks = {}

    # Database
    try:
        await db.execute(text("SELECT 1"))
        checks["database"] = "ok"
    except Exception as e:
        checks["database"] = f"error: {e}"

    # Qdrant
    try:
        vector_store = get_vector_store()
        # Just test connection
        await vector_store.client.get_collections()
        checks["qdrant"] = "ok"
    except Exception as e:
        checks["qdrant"] = f"error: {e}"

    # Embeddings
    try:
        embeddings = get_embedding_service()
        _ = embeddings.encode_single("test")
        checks["embeddings"] = "ok"
    except Exception as e:
        checks["embeddings"] = f"error: {e}"

    # Storage (MinIO)
    try:
        from app.services.storage import get_storage_service
        storage = get_storage_service()
        storage.client.bucket_exists(settings.MINIO_BUCKET)
        checks["storage"] = "ok"
    except Exception as e:
        checks["storage"] = f"error: {e}"

    all_healthy = all(v == "ok" for v in checks.values())

    return {
        "status": "ready" if all_healthy else "not_ready",
        "checks": checks,
    }


@router.get("/live")
async def liveness_check():
    """Liveness check - always returns ok if process is running."""
    return {"status": "alive"}