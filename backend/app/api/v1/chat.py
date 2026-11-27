"""Chat API endpoints with streaming support."""

import uuid
import json
from typing import List, Optional, AsyncGenerator
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, get_db
from app.models.document import Conversation, Message
from app.models.user import User
from app.schemas.document import (
    ChatRequest,
    ChatResponse,
    ChatStreamChunk,
    MessageResponse,
    SourceReference,
)
from app.services.retrieval import get_retrieval_service
from app.services.llm import get_llm_service
from app.core.logging import get_logger

router = APIRouter(prefix="/chat", tags=["chat"])
logger = get_logger(__name__)


@router.post("", response_model=ChatResponse)
async def chat_non_streaming(
    request: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Non-streaming chat endpoint."""
    # Get or create conversation
    conversation = await _get_or_create_conversation(request, current_user, db)

    # Retrieve context
    retrieval = get_retrieval_service()
    context_chunks = await retrieval.retrieve_for_chat(
        user_id=current_user.id,
        query=request.message,
        conversation_doc_ids=conversation.document_ids,
        message_doc_ids=request.document_ids,
        top_k=8,
    )

    # Generate answer
    llm = get_llm_service()
    # Get conversation history
    history = await _get_conversation_history(conversation.id, db)

    answer = await llm.chat(
        question=request.message,
        context_chunks=context_chunks,
        conversation_history=history,
    )

    # Save user message
    user_msg = Message(
        conversation_id=conversation.id,
        role="user",
        content=request.message,
    )
    db.add(user_msg)

    # Save assistant message
    sources = [
        SourceReference(
            doc_id=chunk["doc_id"],
            doc_title=chunk["doc_title"],
            page=chunk["page"],
            chunk=chunk["chunk"],
            score=chunk["score"],
            text=chunk["text"][:500],  # Truncate for storage
        )
        for chunk in context_chunks
    ]
    assistant_msg = Message(
        conversation_id=conversation.id,
        role="assistant",
        content=answer,
        sources=[s.model_dump() for s in sources],
    )
    db.add(assistant_msg)

    # Update conversation timestamp
    from datetime import datetime, timezone
    conversation.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(assistant_msg)

    return ChatResponse(
        message=MessageResponse.model_validate(assistant_msg),
        conversation_id=conversation.id,
    )


@router.post("/stream")
async def chat_streaming(
    request: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Streaming chat endpoint using Server-Sent Events."""
    # Get or create conversation
    conversation = await _get_or_create_conversation(request, current_user, db)

    # Retrieve context
    retrieval = get_retrieval_service()
    context_chunks = await retrieval.retrieve_for_chat(
        user_id=current_user.id,
        query=request.message,
        conversation_doc_ids=conversation.document_ids,
        message_doc_ids=request.document_ids,
        top_k=8,
    )

    # Get conversation history
    history = await _get_conversation_history(conversation.id, db)

    # Create streaming response
    async def event_generator() -> AsyncGenerator[str, None]:
        # Send conversation ID first
        yield f"data: {json.dumps(ChatStreamChunk(type='conversation_id', data=str(conversation.id)).model_dump())}\n\n"

        # Send sources
        sources_data = [
            SourceReference(
                doc_id=chunk["doc_id"],
                doc_title=chunk["doc_title"],
                page=chunk["page"],
                chunk=chunk["chunk"],
                score=chunk["score"],
                text=chunk["text"],
            )
            for chunk in context_chunks
        ]
        yield f"data: {json.dumps(ChatStreamChunk(type='sources', data=[s.model_dump() for s in sources_data]).model_dump())}\n\n"

        # Stream answer
        llm = get_llm_service()
        full_answer = ""

        try:
            async for token in llm.stream_chat(
                question=request.message,
                context_chunks=context_chunks,
                conversation_history=history,
            ):
                full_answer += token
                yield f"data: {json.dumps(ChatStreamChunk(type='content', data=token).model_dump())}\n\n"

            # Save messages to database
            user_msg = Message(
                conversation_id=conversation.id,
                role="user",
                content=request.message,
            )
            db.add(user_msg)

            assistant_msg = Message(
                conversation_id=conversation.id,
                role="assistant",
                content=full_answer,
                sources=[s.model_dump() for s in sources_data],
            )
            db.add(assistant_msg)

            from datetime import datetime, timezone
            conversation.updated_at = datetime.now(timezone.utc)

            await db.commit()
            await db.refresh(assistant_msg)

            # Send final message with ID
            yield f"data: {json.dumps(ChatStreamChunk(type='done', data=MessageResponse.model_validate(assistant_msg).model_dump()).model_dump())}\n\n"

        except Exception as e:
            logger.error("Streaming chat error", error=str(e))
            yield f"data: {json.dumps(ChatStreamChunk(type='error', data=str(e)).model_dump())}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",  # Disable nginx buffering
        },
    )


async def _get_or_create_conversation(
    request: ChatRequest,
    current_user: User,
    db: AsyncSession,
) -> Conversation:
    """Get existing conversation or create new one."""
    if request.conversation_id:
        result = await db.execute(
            select(Conversation).where(
                Conversation.id == request.conversation_id,
                Conversation.user_id == current_user.id,
            )
        )
        conversation = result.scalar_one_or_none()
        if not conversation:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found",
            )
        # Update document IDs if provided
        if request.document_ids is not None:
            conversation.document_ids = request.document_ids
        if request.model_config is not None:
            conversation.model_config = request.model_config
        await db.commit()
        return conversation

    # Create new conversation
    title = request.message[:80] + ("..." if len(request.message) > 80 else "")
    conversation = Conversation(
        user_id=current_user.id,
        title=title,
        document_ids=request.document_ids or [],
        model_config=request.model_config or {},
    )
    db.add(conversation)
    await db.commit()
    await db.refresh(conversation)
    return conversation


async def _get_conversation_history(
    conversation_id: uuid.UUID,
    db: AsyncSession,
    limit: int = 6,
) -> List[dict]:
    """Get recent conversation history for context."""
    result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.desc())
        .limit(limit)
    )
    messages = result.scalars().all()

    # Reverse to chronological order
    return [
        {"role": m.role, "content": m.content}
        for m in reversed(messages)
    ]