"""Cross-encoder reranker service for improving retrieval precision."""

import asyncio
from typing import List, Optional, Tuple

import numpy as np
import torch
from sentence_transformers import CrossEncoder

from app.core.config import get_settings
from app.core.logging import get_logger

settings = get_settings()
logger = get_logger(__name__)


class RerankerService:
    """Service for reranking retrieved chunks using a cross-encoder."""

    _instance: Optional["RerankerService"] = None
    _model: Optional[CrossEncoder] = None

    def __new__(cls) -> "RerankerService":
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self) -> None:
        if self._model is None:
            self._load_model()

    def _load_model(self) -> None:
        """Load the cross-encoder reranker model."""
        logger.info("Loading reranker model", model=settings.RERANKER_MODEL, device=settings.RERANKER_DEVICE)
        try:
            self._model = CrossEncoder(
                settings.RERANKER_MODEL,
                device=settings.RERANKER_DEVICE,
                max_length=512,
            )
            logger.info("Reranker model loaded")
        except Exception as e:
            logger.error("Failed to load reranker model", error=str(e))
            raise

    @property
    def model(self) -> CrossEncoder:
        if self._model is None:
            self._load_model()
        return self._model

    def rerank(
        self,
        query: str,
        texts: List[str],
        top_k: Optional[int] = None,
        batch_size: Optional[int] = None,
    ) -> List[Tuple[int, float]]:
        """Rerank texts by relevance to query.

        Args:
            query: The search query
            texts: List of candidate texts
            top_k: Number of top results to return
            batch_size: Batch size for inference

        Returns:
            List of (original_index, score) tuples sorted by score descending
        """
        if not texts:
            return []

        top_k = top_k or settings.RERANKER_FINAL_K
        batch_size = batch_size or settings.RERANKER_BATCH_SIZE

        # Prepare pairs for cross-encoder
        pairs = [[query, text] for text in texts]

        # Get scores
        scores = self._model.predict(
            pairs,
            batch_size=batch_size,
            show_progress_bar=False,
            convert_to_numpy=True,
        )

        # Sort by score descending
        indexed_scores = list(enumerate(scores))
        indexed_scores.sort(key=lambda x: x[1], reverse=True)

        return indexed_scores[:top_k]

    async def rerank_async(
        self,
        query: str,
        texts: List[str],
        top_k: Optional[int] = None,
        batch_size: Optional[int] = None,
    ) -> List[Tuple[int, float]]:
        """Async wrapper for reranking."""
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(
            None,
            lambda: self.rerank(query, texts, top_k, batch_size),
        )


# Singleton instance
reranker_service = RerankerService()


def get_reranker_service() -> RerankerService:
    """FastAPI dependency for reranker service."""
    return reranker_service