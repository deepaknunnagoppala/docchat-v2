"""Pydantic schemas for documents and conversations."""

import uuid
from datetime import datetime
from typing import List, Optional, Any, Dict
from pydantic import BaseModel, Field, ConfigDict


# ------------------------------------------------------------------
# Document Schemas
# ------------------------------------------------------------------
class DocumentBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    original_filename: str = Field(..., min_length=1, max_length=500)
    file_size: int = Field(..., gt=0)
    mime_type: str = Field(..., pattern=r"^application/pdf$")


class DocumentCreate(DocumentBase):
    storage_path: str


class DocumentUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    status: Optional[str] = Field(None, pattern=r"^(pending|indexing|ready|error)$")
    error_message: Optional[str] = None
    doc_metadata: Optional[Dict[str, Any]] = None


class DocumentResponse(DocumentBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    page_count: int
    chunk_count: int
    storage_path: str
    status: str
    error_message: Optional[str] = None
    doc_metadata: Dict[str, Any]
    created_at: datetime
    updated_at: datetime


class DocumentListResponse(BaseModel):
    documents: List[DocumentResponse]
    total: int
    page: int
    page_size: int


# ------------------------------------------------------------------
# Conversation Schemas
# ------------------------------------------------------------------
class ConversationBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    document_ids: List[uuid.UUID] = Field(default_factory=list)
    model_config: Dict[str, Any] = Field(default_factory=dict)


class ConversationCreate(ConversationBase):
    pass


class ConversationUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=500)
    document_ids: Optional[List[uuid.UUID]] = None
    model_config: Optional[Dict[str, Any]] = None


class ConversationResponse(ConversationBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    created_at: datetime
    updated_at: datetime


class ConversationListResponse(BaseModel):
    conversations: List[ConversationResponse]
    total: int
    page: int
    page_size: int


# ------------------------------------------------------------------
# Message Schemas
# ------------------------------------------------------------------
class SourceReference(BaseModel):
    """Reference to a source chunk used in an answer."""

    doc_id: uuid.UUID
    doc_title: str
    page: int
    chunk: int
    score: float
    text: str


class MessageBase(BaseModel):
    role: str = Field(..., pattern=r"^(user|assistant|system)$")
    content: str


class MessageCreate(MessageBase):
    sources: List[SourceReference] = Field(default_factory=list)
    token_count: Optional[int] = None


class MessageResponse(MessageBase):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    conversation_id: uuid.UUID
    sources: List[SourceReference]
    token_count: Optional[int] = None
    created_at: datetime


class MessageListResponse(BaseModel):
    messages: List[MessageResponse]
    total: int


# ------------------------------------------------------------------
# Chat Schemas
# ------------------------------------------------------------------
class ChatRequest(BaseModel):
    """Request to send a chat message."""

    message: str = Field(..., min_length=1, max_length=10000)
    conversation_id: Optional[uuid.UUID] = None
    document_ids: Optional[List[uuid.UUID]] = None
    model_config: Optional[Dict[str, Any]] = None
    stream: bool = True


class ChatResponse(BaseModel):
    """Non-streaming chat response."""

    message: MessageResponse
    conversation_id: uuid.UUID


class ChatStreamChunk(BaseModel):
    """Single chunk in a streaming chat response."""

    type: str = Field(..., pattern=r"^(content|sources|done|error)$")
    data: Any = None
    conversation_id: Optional[uuid.UUID] = None


# ------------------------------------------------------------------
# Search Schemas
# ------------------------------------------------------------------
class SearchRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=1000)
    document_ids: Optional[List[uuid.UUID]] = None
    top_k: int = Field(default=8, ge=1, le=50)
    use_reranker: bool = True
    use_hybrid: bool = True


class SearchResult(BaseModel):
    doc_id: uuid.UUID
    doc_title: str
    page: int
    chunk: int
    score: float
    text: str


class SearchResponse(BaseModel):
    results: List[SearchResult]
    query: str
    took_ms: int