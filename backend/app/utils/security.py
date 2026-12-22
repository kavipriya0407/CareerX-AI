from datetime import datetime, timedelta, timezone
from typing import Any, Optional, Union
import jwt
from pwdlib import PasswordHash
from fastapi import HTTPException, status
from app.config import settings

# Initialize modern Argon2id password hasher via pwdlib
password_hash = PasswordHash.recommended()

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain-text password against an Argon2id hash."""
    try:
        return password_hash.verify(plain_password, hashed_password)
    except Exception:
        return False

def get_password_hash(password: str) -> str:
    """Hash a plain-text password using Argon2id."""
    return password_hash.hash(password)

def validate_password_strength(password: str) -> Optional[str]:
    """Validate password length and basic strength criteria. Returns error message or None."""
    if len(password) < 6:
        return "Password must be at least 6 characters long."
    if len(password) > 128:
        return "Password must not exceed 128 characters."
    return None

def create_access_token(
    subject: Union[str, int],
    expires_delta: Optional[timedelta] = None,
    role: str = "STUDENT",
) -> str:
    """Generate a signed JWT access token for the authenticated user subject and role."""
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    payload: dict[str, Any] = {
        "sub": str(subject),
        "role": (role or "STUDENT").upper(),
        "iat": now,
        "exp": expire,
        "type": "access",
    }

    encoded_jwt = jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

def decode_access_token(token: str) -> dict:
    """Decode and validate a JWT access token signature and expiration."""
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM]
        )
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session token has expired. Please sign in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )
