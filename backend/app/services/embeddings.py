"""Embedding service for text vectorization."""

import asyncio
from typing import List, Optional

import numpy as np
import torch
from sentence_transformers import SentenceTransformer

from app.core.config import get_settings
from app.core.logging import get_logger

settings = get_settings()
logger = get_logger(__name__)


class EmbeddingService:
    """Service for generating text embeddings."""

    _instance: Optional["EmbeddingService"] = None
    _model: Optional[SentenceTransformer] = None

    def __new__(cls) -> "EmbeddingService":
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self) -> None:
        if self._model is None:
            self._load_model()

    def _load_model(self) -> None:
        """Load the embedding model."""
        logger.info("Loading embedding model", model=settings.EMBEDDING_MODEL, device=settings.EMBEDDING_DEVICE)
        try:
            self._model = SentenceTransformer(
                settings.EMBEDDING_MODEL,
                device=settings.EMBEDDING_DEVICE,
            )
            # Verify dimension
            test_emb = self._model.encode(["test"], convert_to_numpy=True, normalize_embeddings=settings.EMBEDDING_NORMALIZE)
            actual_dim = test_emb.shape[1]
            if actual_dim != settings.EMBEDDING_DIMENSION:
                logger.warning(
                    "Embedding dimension mismatch",
                    expected=settings.EMBEDDING_DIMENSION,
                    actual=actual_dim,
                )
            logger.info("Embedding model loaded", dimension=actual_dim)
        except Exception as e:
            logger.error("Failed to load embedding model", error=str(e))
            raise

    @property
    def model(self) -> SentenceTransformer:
        if self._model is None:
            self._load_model()
        return self._model

    @property
    def dimension(self) -> int:
        return settings.EMBEDDING_DIMENSION

    def encode(
        self,
        texts: List[str],
        batch_size: Optional[int] = None,
        normalize: Optional[bool] = None,
        show_progress_bar: bool = False,
    ) -> np.ndarray:
        """Encode texts to embeddings.

        Args:
            texts: List of texts to embed
            batch_size: Batch size for encoding
            normalize: Whether to L2-normalize embeddings
            show_progress_bar: Show progress bar

        Returns:
            numpy array of shape (len(texts), dimension)
        """
        if not texts:
            return np.empty((0, self.dimension), dtype=np.float32)

        batch_size = batch_size or settings.EMBEDDING_BATCH_SIZE
        normalize = normalize if normalize is not None else settings.EMBEDDING_NORMALIZE

        embeddings = self._model.encode(
            texts,
            batch_size=batch_size,
            convert_to_numpy=True,
            normalize_embeddings=normalize,
            show_progress_bar=show_progress_bar,
        )

        return embeddings.astype(np.float32)

    async def encode_async(
        self,
        texts: List[str],
        batch_size: Optional[int] = None,
        normalize: Optional[bool] = None,
    ) -> np.ndarray:
        """Async wrapper for encoding (runs in thread pool)."""
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(
            None,
            lambda: self.encode(texts, batch_size, normalize),
        )

    def encode_single(self, text: str) -> np.ndarray:
        """Encode a single text."""
        return self.encode([text])[0]

    async def encode_single_async(self, text: str) -> np.ndarray:
        """Async encode a single text."""
        return (await self.encode_async([text]))[0]


# Singleton instance
embedding_service = EmbeddingService()


def get_embedding_service() -> EmbeddingService:
    """FastAPI dependency for embedding service."""
    return embedding_service