"""Retrieval service combining hybrid search and reranking."""

import uuid
from typing import List, Optional, Dict, Any

from app.core.config import get_settings
from app.core.logging import get_logger
from app.services.embeddings import get_embedding_service
from app.services.reranker import get_reranker_service
from app.services.vector_store import get_vector_store

settings = get_settings()
logger = get_logger(__name__)


class RetrievalService:
    """High-level retrieval service combining all search stages."""

    def __init__(self):
        self.embeddings = get_embedding_service()
        self.reranker = get_reranker_service()
        self.vector_store = get_vector_store()

    async def retrieve(
        self,
        user_id: uuid.UUID,
        query: str,
        doc_ids: Optional[List[uuid.UUID]] = None,
        top_k: int = 8,
        use_hybrid: bool = True,
        use_reranker: bool = True,
    ) -> List[Dict[str, Any]]:
        """Full retrieval pipeline: embed -> hybrid search -> rerank.

        Args:
            user_id: Owner user ID
            query: Search query
            doc_ids: Optional document IDs to filter
            top_k: Final number of results
            use_hybrid: Whether to use hybrid search
            use_reranker: Whether to apply cross-encoder reranking

        Returns:
            List of result dicts with keys: doc_id, doc_title, page, chunk, score, text
        """
        # 1. Generate query embedding
        dense_vector = await self.embeddings.encode_single_async(query)

        # 2. Hybrid search
        if use_hybrid:
            # For now, use dense only; sparse BM25 requires additional setup
            # TODO: Add sparse vector generation (BM25/Tantivy)
            search_results = await self.vector_store.dense_search(
                user_id=user_id,
                dense_vector=dense_vector,
                doc_ids=doc_ids,
                top_k=settings.RETRIEVAL_DENSE_TOP_K,
            )
        else:
            search_results = await self.vector_store.dense_search(
                user_id=user_id,
                dense_vector=dense_vector,
                doc_ids=doc_ids,
                top_k=settings.RETRIEVAL_DENSE_TOP_K,
            )

        if not search_results:
            return []

        # 3. Extract texts for reranking
        texts = [point.payload["text"] for point in search_results]

        # 4. Rerank if enabled
        if use_reranker and len(texts) > 1:
            reranked = await self.reranker.rerank_async(
                query=query,
                texts=texts,
                top_k=min(settings.RERANKER_FINAL_K, len(texts)),
            )

            # Map back to original results
            final_results = []
            for orig_idx, score in reranked:
                point = search_results[orig_idx]
                final_results.append({
                    "doc_id": uuid.UUID(point.payload["doc_id"]),
                    "doc_title": point.payload["doc_title"],
                    "page": point.payload["page_num"],
                    "chunk": point.payload["chunk_index"],
                    "score": float(score),
                    "text": point.payload["text"],
                })
        else:
            # Use original scores
            final_results = []
            for point in search_results[:top_k]:
                final_results.append({
                    "doc_id": uuid.UUID(point.payload["doc_id"]),
                    "doc_title": point.payload["doc_title"],
                    "page": point.payload["page_num"],
                    "chunk": point.payload["chunk_index"],
                    "score": point.score,
                    "text": point.payload["text"],
                })

        # 5. Limit to top_k
        return final_results[:top_k]

    async def retrieve_for_chat(
        self,
        user_id: uuid.UUID,
        query: str,
        conversation_doc_ids: Optional[List[uuid.UUID]] = None,
        message_doc_ids: Optional[List[uuid.UUID]] = None,
        top_k: int = 8,
    ) -> List[Dict[str, Any]]:
        """Retrieve context for chat, respecting conversation and message-level doc filters.

        Priority: message_doc_ids > conversation_doc_ids > all user docs
        """
        # Determine effective document filter
        doc_ids = message_doc_ids or conversation_doc_ids

        return await self.retrieve(
            user_id=user_id,
            query=query,
            doc_ids=doc_ids,
            top_k=top_k,
            use_hybrid=True,
            use_reranker=True,
        )


# Global instance
_retrieval_service: Optional[RetrievalService] = None


def get_retrieval_service() -> RetrievalService:
    """FastAPI dependency for retrieval service."""
    global _retrieval_service
    if _retrieval_service is None:
        _retrieval_service = RetrievalService()
    return _retrieval_service