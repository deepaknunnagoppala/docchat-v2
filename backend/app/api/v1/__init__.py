"""API v1 router."""

from fastapi import APIRouter

from app.api.v1 import auth, documents, conversations, chat, search, health

router = APIRouter()

router.include_router(auth.router)
router.include_router(documents.router)
router.include_router(conversations.router)
router.include_router(chat.router)
router.include_router(search.router)
router.include_router(health.router)