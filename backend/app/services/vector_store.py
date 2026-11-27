"""Qdrant vector store service for document embeddings."""

import uuid
from typing import List, Optional, Dict, Any, Tuple

from qdrant_client import AsyncQdrantClient
from qdrant_client.models import (
    Distance,
    VectorParams,
    SparseVectorParams,
    SparseIndexParams,
    PointStruct,
    Filter,
    FieldCondition,
    MatchValue,
    MatchAny,
    SearchRequest,
    FusionQuery,
    Fusion,
    Prefetch,
    ScoredPoint,
)

from app.core.config import get_settings
from app.core.logging import get_logger

settings = get_settings()
logger = get_logger(__name__)


class VectorStoreService:
    """Service for managing Qdrant collections and vector operations."""

    def __init__(self, client: Optional[AsyncQdrantClient] = None):
        self._client = client
        self._collection_cache: Dict[str, bool] = {}

    @property
    def client(self) -> AsyncQdrantClient:
        if self._client is None:
            self._client = AsyncQdrantClient(
                url=settings.QDRANT_URL,
                api_key=settings.QDRANT_API_KEY,
            )
        return self._client

    def _collection_name(self, user_id: uuid.UUID) -> str:
        """Generate collection name for a user."""
        return f"{settings.QDRANT_COLLECTION_PREFIX}{user_id}"

    async def ensure_collection(self, user_id: uuid.UUID) -> bool:
        """Create collection for user if it doesn't exist."""
        collection_name = self._collection_name(user_id)

        if collection_name in self._collection_cache:
            return True

        try:
            collections = await self.client.get_collections()
            exists = any(c.name == collection_name for c in collections.collections)

            if not exists:
                await self.client.create_collection(
                    collection_name=collection_name,
                    vectors_config={
                        "dense": VectorParams(
                            size=settings.EMBEDDING_DIMENSION,
                            distance=Distance.COSINE,
                        )
                    },
                    sparse_vectors_config={
                        "sparse": SparseVectorParams(
                            index=SparseIndexParams(on_disk=False)
                        )
                    },
                )
                logger.info("Created Qdrant collection", collection=collection_name)

            # Create payload indexes for filtering
            await self._create_payload_indexes(collection_name)

            self._collection_cache[collection_name] = True
            return True

        except Exception as e:
            logger.error("Failed to ensure collection", collection=collection_name, error=str(e))
            raise

    async def _create_payload_indexes(self, collection_name: str) -> None:
        """Create payload indexes for efficient filtering."""
        indexes = [
            ("doc_id", "keyword"),
            ("page_num", "integer"),
            ("tags", "keyword"),
        ]

        for field_name, field_type in indexes:
            try:
                await self.client.create_payload_index(
                    collection_name=collection_name,
                    field_name=field_name,
                    field_schema=field_type,
                )
            except Exception:
                # Index might already exist
                pass

    async def upsert_chunks(
        self,
        user_id: uuid.UUID,
        doc_id: uuid.UUID,
        doc_title: str,
        chunks: List[Dict[str, Any]],
        dense_vectors: List[List[float]],
        sparse_vectors: Optional[List[Dict[str, Any]]] = None,
    ) -> int:
        """Upsert document chunks to Qdrant.

        Args:
            user_id: Owner user ID
            doc_id: Document ID
            doc_title: Document title
            chunks: List of chunk dicts with keys: text, page_num, chunk_index, tags
            dense_vectors: Dense embeddings for each chunk
            sparse_vectors: Optional sparse (BM25) vectors

        Returns:
            Number of points upserted
        """
        await self.ensure_collection(user_id)
        collection_name = self._collection_name(user_id)

        points = []
        for i, (chunk, dense_vec) in enumerate(zip(chunks, dense_vectors)):
            point_id = uuid.uuid4()

            payload = {
                "doc_id": str(doc_id),
                "doc_title": doc_title,
                "page_num": chunk["page_num"],
                "chunk_index": chunk["chunk_index"],
                "text": chunk["text"],
                "tags": chunk.get("tags", []),
            }

            vectors = {"dense": dense_vec}
            if sparse_vectors and i < len(sparse_vectors):
                vectors["sparse"] = sparse_vectors[i]

            points.append(PointStruct(
                id=str(point_id),
                vector=vectors,
                payload=payload,
            ))

        # Batch upsert
        batch_size = 100
        for i in range(0, len(points), batch_size):
            batch = points[i:i + batch_size]
            await self.client.upsert(
                collection_name=collection_name,
                points=batch,
                wait=True,
            )

        logger.info("Upserted chunks", collection=collection_name, count=len(points), doc_id=str(doc_id))
        return len(points)

    async def delete_document(self, user_id: uuid.UUID, doc_id: uuid.UUID) -> int:
        """Delete all chunks for a document."""
        collection_name = self._collection_name(user_id)

        result = await self.client.delete(
            collection_name=collection_name,
            points_selector=Filter(
                must=[
                    FieldCondition(key="doc_id", match=MatchValue(value=str(doc_id)))
                ]
            ),
            wait=True,
        )

        logger.info("Deleted document chunks", collection=collection_name, doc_id=str(doc_id))
        return result.deleted_count if hasattr(result, 'deleted_count') else 0

    async def hybrid_search(
        self,
        user_id: uuid.UUID,
        query: str,
        dense_vector: List[float],
        sparse_vector: Optional[Dict[str, Any]] = None,
        doc_ids: Optional[List[uuid.UUID]] = None,
        top_k: int = 50,
        fusion_type: str = "rrf",
        rrf_k: int = 60,
    ) -> List[ScoredPoint]:
        """Perform hybrid search (dense + sparse) with fusion.

        Args:
            user_id: Owner user ID
            query: Search query (for logging)
            dense_vector: Dense query embedding
            sparse_vector: Optional sparse query vector (BM25)
            doc_ids: Optional list of document IDs to filter
            top_k: Number of results to return
            fusion_type: Fusion method - "rrf" or "dbsf"
            rrf_k: RRF constant

        Returns:
            List of scored points
        """
        collection_name = self._collection_name(user_id)

        # Build filter
        filter_condition = None
        if doc_ids:
            filter_condition = Filter(
                must=[
                    FieldCondition(
                        key="doc_id",
                        match=MatchAny(any=[str(d) for d in doc_ids])
                    )
                ]
            )

        # Prepare prefetches for fusion
        prefetches = []

        # Dense search
        prefetches.append(Prefetch(
            query=dense_vector,
            using="dense",
            limit=top_k * 2,
            filter=filter_condition,
        ))

        # Sparse search (if available)
        if sparse_vector:
            prefetches.append(Prefetch(
                query=sparse_vector,
                using="sparse",
                limit=top_k * 2,
                filter=filter_condition,
            ))

        # Fusion query
        if fusion_type == "rrf":
            fusion = Fusion.RRF
        else:
            fusion = Fusion.DBSF

        search_request = SearchRequest(
            prefetch=prefetches,
            query=FusionQuery(fusion=fusion, rrf_k=rrf_k),
            limit=top_k,
            with_payload=True,
            with_vectors=False,
        )

        try:
            results = await self.client.search_batch(
                collection_name=collection_name,
                requests=[search_request],
            )
            return results[0] if results else []
        except Exception as e:
            logger.error("Hybrid search failed", collection=collection_name, error=str(e))
            raise

    async def dense_search(
        self,
        user_id: uuid.UUID,
        dense_vector: List[float],
        doc_ids: Optional[List[uuid.UUID]] = None,
        top_k: int = 50,
    ) -> List[ScoredPoint]:
        """Pure dense vector search."""
        collection_name = self._collection_name(user_id)

        filter_condition = None
        if doc_ids:
            filter_condition = Filter(
                must=[
                    FieldCondition(
                        key="doc_id",
                        match=MatchAny(any=[str(d) for d in doc_ids])
                    )
                ]
            )

        results = await self.client.search(
            collection_name=collection_name,
            query_vector=("dense", dense_vector),
            query_filter=filter_condition,
            limit=top_k,
            with_payload=True,
            with_vectors=False,
        )

        return results

    async def get_collection_info(self, user_id: uuid.UUID) -> Dict[str, Any]:
        """Get collection statistics."""
        collection_name = self._collection_name(user_id)
        try:
            info = await self.client.get_collection(collection_name)
            return {
                "name": collection_name,
                "vectors_count": info.vectors_count,
                "points_count": info.points_count,
                "status": info.status,
            }
        except Exception:
            return {"name": collection_name, "exists": False}

    async def close(self) -> None:
        """Close the client connection."""
        if self._client:
            await self._client.close()
            self._client = None


# Global instance
_vector_store: Optional[VectorStoreService] = None


def get_vector_store() -> VectorStoreService:
    """FastAPI dependency for vector store."""
    global _vector_store
    if _vector_store is None:
        _vector_store = VectorStoreService()
    return _vector_store