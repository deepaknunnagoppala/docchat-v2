"""MinIO/S3 object storage service for document files."""

import uuid
from io import BytesIO
from typing import Optional, BinaryIO
from datetime import timedelta

from minio import Minio
from minio.error import S3Error

from app.core.config import get_settings
from app.core.logging import get_logger

settings = get_settings()
logger = get_logger(__name__)


class StorageService:
    """Service for managing document files in MinIO/S3."""

    _instance: Optional["StorageService"] = None
    _client: Optional[Minio] = None

    def __new__(cls) -> "StorageService":
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        if self._client is None:
            self._init_client()

    def _init_client(self) -> None:
        """Initialize MinIO client."""
        endpoint = settings.MINIO_ENDPOINT.replace("http://", "").replace("https://", "")
        self._client = Minio(
            endpoint,
            access_key=settings.MINIO_ACCESS_KEY,
            secret_key=settings.MINIO_SECRET_KEY,
            secure=settings.MINIO_SECURE,
            region=settings.MINIO_REGION,
        )

        # Ensure bucket exists
        self._ensure_bucket()

    def _ensure_bucket(self) -> None:
        """Create bucket if it doesn't exist."""
        try:
            if not self._client.bucket_exists(settings.MINIO_BUCKET):
                self._client.make_bucket(settings.MINIO_BUCKET)
                logger.info("Created MinIO bucket", bucket=settings.MINIO_BUCKET)
        except S3Error as e:
            logger.error("Failed to ensure bucket", bucket=settings.MINIO_BUCKET, error=str(e))
            raise

    @property
    def client(self) -> Minio:
        return self._client

    def _object_path(self, user_id: uuid.UUID, doc_id: uuid.UUID) -> str:
        """Generate object path for a document."""
        return f"{user_id}/{doc_id}/{doc_id}.pdf"

    def upload_document(
        self,
        user_id: uuid.UUID,
        doc_id: uuid.UUID,
        pdf_bytes: bytes,
        content_type: str = "application/pdf",
    ) -> str:
        """Upload document to MinIO.

        Returns:
            Object path (storage_path)
        """
        object_path = self._object_path(user_id, doc_id)

        try:
            self._client.put_object(
                bucket_name=settings.MINIO_BUCKET,
                object_name=object_path,
                data=BytesIO(pdf_bytes),
                length=len(pdf_bytes),
                content_type=content_type,
            )
            logger.info("Document uploaded", path=object_path, size=len(pdf_bytes))
            return object_path
        except S3Error as e:
            logger.error("Failed to upload document", path=object_path, error=str(e))
            raise

    def download_document(self, object_path: str) -> bytes:
        """Download document from MinIO."""
        try:
            response = self._client.get_object(settings.MINIO_BUCKET, object_path)
            data = response.read()
            response.close()
            response.release_conn()
            return data
        except S3Error as e:
            logger.error("Failed to download document", path=object_path, error=str(e))
            raise

    def delete_document(self, user_id: uuid.UUID, doc_id: uuid.UUID) -> bool:
        """Delete document from MinIO."""
        object_path = self._object_path(user_id, doc_id)
        try:
            self._client.remove_object(settings.MINIO_BUCKET, object_path)
            logger.info("Document deleted", path=object_path)
            return True
        except S3Error as e:
            logger.error("Failed to delete document", path=object_path, error=str(e))
            return False

    def get_presigned_url(
        self,
        user_id: uuid.UUID,
        doc_id: uuid.UUID,
        expiry: Optional[int] = None,
    ) -> str:
        """Generate presigned URL for document access."""
        object_path = self._object_path(user_id, doc_id)
        expiry = expiry or settings.MINIO_PRESIGNED_URL_EXPIRY

        try:
            url = self._client.presigned_get_object(
                settings.MINIO_BUCKET,
                object_path,
                expires=timedelta(seconds=expiry),
            )
            return url
        except S3Error as e:
            logger.error("Failed to generate presigned URL", path=object_path, error=str(e))
            raise

    def document_exists(self, user_id: uuid.UUID, doc_id: uuid.UUID) -> bool:
        """Check if document exists in storage."""
        object_path = self._object_path(user_id, doc_id)
        try:
            self._client.stat_object(settings.MINIO_BUCKET, object_path)
            return True
        except S3Error:
            return False


# Global instance
_storage_service: Optional[StorageService] = None


def get_storage_service() -> StorageService:
    """FastAPI dependency for storage service."""
    global _storage_service
    if _storage_service is None:
        _storage_service = StorageService()
    return _storage_service