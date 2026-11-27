"""Security utilities: JWT, password hashing, API keys."""

from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID

from jose import jwt, JWTError
from passlib.context import CryptContext
from pydantic import BaseModel

from app.core.config import get_settings


settings = get_settings()

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto", bcrypt__rounds=settings.BCRYPT_ROUNDS)


class TokenPayload(BaseModel):
    """JWT token payload structure."""

    sub: str  # user_id
    email: str
    exp: int
    iat: int
    type: str  # "access" or "refresh"
    jti: Optional[str] = None  # JWT ID for revocation


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against its hash."""
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    """Hash a password."""
    return pwd_context.hash(password)


def create_access_token(user_id: UUID, email: str) -> str:
    """Create a short-lived access token."""
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = TokenPayload(
        sub=str(user_id),
        email=email,
        exp=int(expire.timestamp()),
        iat=int(now.timestamp()),
        type="access",
    )
    return jwt.encode(payload.model_dump(), settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_refresh_token(user_id: UUID, email: str) -> str:
    """Create a long-lived refresh token."""
    now = datetime.now(timezone.utc)
    expire = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    payload = TokenPayload(
        sub=str(user_id),
        email=email,
        exp=int(expire.timestamp()),
        iat=int(now.timestamp()),
        type="refresh",
    )
    return jwt.encode(payload.model_dump(), settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_token(token: str) -> Optional[TokenPayload]:
    """Decode and validate a JWT token."""
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        return TokenPayload(**payload)
    except JWTError:
        return None


def create_api_key() -> tuple[str, str]:
    """Generate a new API key and its hash.

    Returns:
        tuple: (plain_key, key_hash)
    """
    import secrets
    import hashlib

    # Format: dk_<random>
    random_part = secrets.token_urlsafe(32)
    plain_key = f"{settings.API_KEY_PREFIX}{random_part}"
    key_hash = hashlib.sha256(plain_key.encode()).hexdigest()
    return plain_key, key_hash


def verify_api_key(plain_key: str, key_hash: str) -> bool:
    """Verify an API key against its hash."""
    import hashlib
    computed_hash = hashlib.sha256(plain_key.encode()).hexdigest()
    return computed_hash == key_hash