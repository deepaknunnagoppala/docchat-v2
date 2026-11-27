"""Document ingestion service: PDF processing, chunking, embedding, indexing."""

import hashlib
import uuid
from io import BytesIO
from typing import List, Dict, Any, Optional, BinaryIO
from pathlib import Path

import pdfplumber
from pypdf import PdfReader
from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.core.config import get_settings
from app.core.logging import get_logger
from app.services.embeddings import get_embedding_service
from app.services.vector_store import get_vector_store
from app.services.reranker import get_reranker_service  # for sparse vectors (future)

settings = get_settings()
logger = get_logger(__name__)


class IngestionService:
    """Service for processing and indexing documents."""

    def __init__(self):
        self.embeddings = get_embedding_service()
        self.vector_store = get_vector_store()
        self.text_splitter = RecursiveCharacterTextSplitter(
            chunk_size=settings.CHUNK_SIZE,
            chunk_overlap=settings.CHUNK_OVERLAP,
            separators=settings.CHUNK_SEPARATORS,
        )

    def extract_pdf_content(self, pdf_bytes: bytes) -> Dict[str, Any]:
        """Extract text and metadata from PDF.

        Returns:
            Dict with keys: pages, page_count, metadata
        """
        # Use pdfplumber for better text extraction
        pages = []
        metadata = {}

        with pdfplumber.open(BytesIO(pdf_bytes)) as pdf:
            metadata = pdf.metadata or {}
            for page_num, page in enumerate(pdf.pages, 1):
                text = page.extract_text() or ""
                if text.strip():
                    pages.append({
                        "page": page_num,
                        "text": text,
                    })

        # Fallback to pypdf if pdfplumber fails
        if not pages:
            reader = PdfReader(BytesIO(pdf_bytes))
            metadata = reader.metadata or {}
            for page_num, page in enumerate(reader.pages, 1):
                text = page.extract_text() or ""
                if text.strip():
                    pages.append({
                        "page": page_num,
                        "text": text,
                    })

        return {
            "pages": pages,
            "page_count": len(pages),
            "metadata": metadata,
        }

    def chunk_pages(self, pages: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Split pages into overlapping chunks with page tracking."""
        chunks = []

        for page in pages:
            page_chunks = self.text_splitter.split_text(page["text"])

            for chunk_idx, chunk_text in enumerate(page_chunks, 1):
                chunks.append({
                    "page_num": page["page"],
                    "chunk_index": chunk_idx,
                    "text": chunk_text,
                    "tags": [],  # Can be extended for section tags
                })

        return chunks

    def compute_file_hash(self, pdf_bytes: bytes) -> str:
        """Compute SHA256 hash of file for deduplication."""
        return hashlib.sha256(pdf_bytes).hexdigest()

    async def process_document(
        self,
        user_id: uuid.UUID,
        doc_id: uuid.UUID,
        doc_title: str,
        pdf_bytes: bytes,
    ) -> Dict[str, Any]:
        """Full ingestion pipeline for a document.

        Returns:
            Dict with processing results
        """
        logger.info("Starting document ingestion", user_id=str(user_id), doc_id=str(doc_id))

        # 1. Extract content
        extracted = self.extract_pdf_content(pdf_bytes)
        pages = extracted["pages"]
        page_count = extracted["page_count"]

        if not pages:
            raise ValueError("No extractable text found in PDF")

        # 2. Chunk
        chunks = self.chunk_pages(pages)
        chunk_count = len(chunks)

        if not chunks:
            raise ValueError("No chunks generated from PDF")

        logger.info("Document chunked", doc_id=str(doc_id), pages=page_count, chunks=chunk_count)

        # 3. Generate embeddings
        chunk_texts = [chunk["text"] for chunk in chunks]
        dense_vectors = await self.embeddings.encode_async(chunk_texts)

        # 4. Generate sparse vectors (BM25) - placeholder for now
        # TODO: Implement BM25 sparse vectors using Tantivy or similar
        sparse_vectors = None

        # 5. Upsert to Qdrant
        await self.vector_store.upsert_chunks(
            user_id=user_id,
            doc_id=doc_id,
            doc_title=doc_title,
            chunks=chunks,
            dense_vectors=dense_vectors.tolist(),
            sparse_vectors=sparse_vectors,
        )

        logger.info("Document ingestion complete", doc_id=str(doc_id), chunks_indexed=chunk_count)

        return {
            "page_count": page_count,
            "chunk_count": chunk_count,
            "status": "ready",
        }

    async def reindex_document(
        self,
        user_id: uuid.UUID,
        doc_id: uuid.UUID,
        doc_title: str,
        pdf_bytes: bytes,
    ) -> Dict[str, Any]:
        """Re-index an existing document (delete old, insert new)."""
        # Delete old vectors
        await self.vector_store.delete_document(user_id, doc_id)

        # Process as new
        return await self.process_document(user_id, doc_id, doc_title, pdf_bytes)


# Global instance
_ingestion_service: Optional[IngestionService] = None


def get_ingestion_service() -> IngestionService:
    """FastAPI dependency for ingestion service."""
    global _ingestion_service
    if _ingestion_service is None:
        _ingestion_service = IngestionService()
    return _ingestion_service