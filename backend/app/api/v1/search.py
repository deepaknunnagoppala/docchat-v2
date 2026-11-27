"""Search API endpoints for debugging and direct retrieval."""

import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.models.user import User
from app.schemas.document import SearchRequest, SearchResponse, SearchResult
from app.services.retrieval import get_retrieval_service
from app.services.embeddings import get_embedding_service
from app.services.vector_store import get_vector_store
from app.core.logging import get_logger

router = APIRouter(prefix="/search", tags=["search"])
logger = get_logger(__name__)


@router.post("", response_model=SearchResponse)
async def search(
    request: SearchRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Search across user's documents."""
    import time
    start_time = time.perf_counter()

    retrieval = get_retrieval_service()
    results = await retrieval.retrieve(
        user_id=current_user.id,
        query=request.query,
        doc_ids=request.document_ids,
        top_k=request.top_k,
        use_hybrid=request.use_hybrid,
        use_reranker=request.use_reranker,
    )

    took_ms = int((time.perf_counter() - start_time) * 1000)

    return SearchResponse(
        results=[
            SearchResult(
                doc_id=r["doc_id"],
                doc_title=r["doc_title"],
                page=r["page"],
                chunk=r["chunk"],
                score=r["score"],
                text=r["text"],
            )
            for r in results
        ],
        query=request.query,
        took_ms=took_ms,
    )


@router.get("/debug/vector-store")
async def debug_vector_store(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Debug endpoint to check vector store status."""
    vector_store = get_vector_store()
    info = await vector_store.get_collection_info(current_user.id)
    return info


@router.post("/debug/embedding")
async def debug_embedding(
    text: str = Query(..., min_length=1, max_length=1000),
    current_user: User = Depends(get_current_user),
):
    """Debug endpoint to test embedding generation."""
    embeddings = get_embedding_service()
    vector = await embeddings.encode_single_async(text)
    return {
        "text": text,
        "dimension": len(vector),
        "vector_preview": vector[:10].tolist(),
    }