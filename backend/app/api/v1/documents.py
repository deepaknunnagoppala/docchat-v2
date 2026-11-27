"""Document management API endpoints."""

import uuid
from typing import List, Optional
from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.models.document import Document
from app.models.user import User
from app.schemas.document import (
    DocumentResponse,
    DocumentListResponse,
    DocumentUpdate,
)
from app.services.ingestion import get_ingestion_service
from app.services.storage import get_storage_service
from app.core.logging import get_logger

router = APIRouter(prefix="/documents", tags=["documents"])
logger = get_logger(__name__)


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upload a PDF document and start indexing."""
    # Validate file type
    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files are allowed",
        )

    # Read file
    pdf_bytes = await file.read()

    # Check file size
    max_size = 50 * 1024 * 1024  # 50 MB
    if len(pdf_bytes) > max_size:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File size exceeds 50 MB limit",
        )

    # Create document record
    doc_id = uuid.uuid4()
    document = Document(
        id=doc_id,
        user_id=current_user.id,
        title=file.filename,
        original_filename=file.filename,
        file_size=len(pdf_bytes),
        page_count=0,
        chunk_count=0,
        mime_type=file.content_type,
        storage_path="",  # Will be set after upload
        status="pending",
    )
    db.add(document)
    await db.commit()
    await db.refresh(document)

    # Upload to MinIO
    storage = get_storage_service()
    storage_path = storage.upload_document(current_user.id, doc_id, pdf_bytes)
    document.storage_path = storage_path
    await db.commit()

    # Trigger background ingestion
    # TODO: Use ARQ worker for background processing
    # For now, process inline (will be slow for large files)
    try:
        document.status = "indexing"
        await db.commit()

        ingestion = get_ingestion_service()
        result = await ingestion.process_document(
            user_id=current_user.id,
            doc_id=doc_id,
            doc_title=file.filename,
            pdf_bytes=pdf_bytes,
        )

        document.page_count = result["page_count"]
        document.chunk_count = result["chunk_count"]
        document.status = result["status"]
        await db.commit()
        await db.refresh(document)

    except Exception as e:
        logger.error("Document ingestion failed", doc_id=str(doc_id), error=str(e))
        document.status = "error"
        document.error_message = str(e)
        await db.commit()

    return DocumentResponse.model_validate(document)


@router.get("", response_model=DocumentListResponse)
async def list_documents(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status_filter: Optional[str] = Query(None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List user's documents with pagination."""
    query = select(Document).where(Document.user_id == current_user.id)

    if status_filter:
        query = query.where(Document.status == status_filter)

    # Total count
    count_query = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_query)).scalar_one()

    # Paginated results
    query = query.order_by(Document.created_at.desc()).offset((page - 1) * page_size).limit(page_size)
    result = await db.execute(query)
    documents = result.scalars().all()

    return DocumentListResponse(
        documents=[DocumentResponse.model_validate(d) for d in documents],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{doc_id}", response_model=DocumentResponse)
async def get_document(
    doc_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get document details."""
    result = await db.execute(
        select(Document).where(Document.id == doc_id, Document.user_id == current_user.id)
    )
    document = result.scalar_one_or_none()

    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    return DocumentResponse.model_validate(document)


@router.patch("/{doc_id}", response_model=DocumentResponse)
async def update_document(
    doc_id: uuid.UUID,
    doc_update: DocumentUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update document metadata."""
    result = await db.execute(
        select(Document).where(Document.id == doc_id, Document.user_id == current_user.id)
    )
    document = result.scalar_one_or_none()

    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    if doc_update.title is not None:
        document.title = doc_update.title
    if doc_update.status is not None:
        document.status = doc_update.status
    if doc_update.error_message is not None:
        document.error_message = doc_update.error_message
    if doc_update.doc_metadata is not None:
        document.doc_metadata = doc_update.doc_metadata

    await db.commit()
    await db.refresh(document)

    return DocumentResponse.model_validate(document)


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    doc_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a document and its vectors."""
    result = await db.execute(
        select(Document).where(Document.id == doc_id, Document.user_id == current_user.id)
    )
    document = result.scalar_one_or_none()

    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    # Delete from Qdrant
    from app.services.vector_store import get_vector_store
    vector_store = get_vector_store()
    await vector_store.delete_document(current_user.id, doc_id)

    # Delete from MinIO
    storage = get_storage_service()
    storage.delete_document(current_user.id, doc_id)

    # Delete from Postgres
    await db.delete(document)
    await db.commit()


@router.post("/{doc_id}/reindex", response_model=DocumentResponse)
async def reindex_document(
    doc_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Re-index a document (re-process PDF)."""
    result = await db.execute(
        select(Document).where(Document.id == doc_id, Document.user_id == current_user.id)
    )
    document = result.scalar_one_or_none()

    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    # Download from MinIO
    storage = get_storage_service()
    try:
        pdf_bytes = storage.download_document(document.storage_path)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document file not found in storage",
        )

    # Re-index
    document.status = "indexing"
    document.error_message = None
    await db.commit()

    try:
        ingestion = get_ingestion_service()
        result = await ingestion.reindex_document(
            user_id=current_user.id,
            doc_id=doc_id,
            doc_title=document.title,
            pdf_bytes=pdf_bytes,
        )

        document.page_count = result["page_count"]
        document.chunk_count = result["chunk_count"]
        document.status = result["status"]
        await db.commit()
        await db.refresh(document)

    except Exception as e:
        logger.error("Document reindex failed", doc_id=str(doc_id), error=str(e))
        document.status = "error"
        document.error_message = str(e)
        await db.commit()

    return DocumentResponse.model_validate(document)


@router.get("/{doc_id}/download")
async def download_document(
    doc_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get presigned download URL for a document."""
    result = await db.execute(
        select(Document).where(Document.id == doc_id, Document.user_id == current_user.id)
    )
    document = result.scalar_one_or_none()

    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    storage = get_storage_service()
    url = storage.get_presigned_url(current_user.id, doc_id)

    return {"url": url, "filename": document.original_filename}