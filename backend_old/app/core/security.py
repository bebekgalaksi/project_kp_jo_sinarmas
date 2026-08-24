# ─── Core Security (JWT) ─────────────────────────────────────
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional
from jose import jwt, JWTError, ExpiredSignatureError
from app.core.config import settings
from app.core.exceptions import UnauthorizedError

def create_access_token(subject: str | Any, expires_delta: Optional[timedelta] = None) -> str:
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode = {"exp": expire, "sub": str(subject)}
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)

def verify_access_token(token: str) -> Dict[str, Any]:
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except ExpiredSignatureError:
        raise UnauthorizedError("Token autentikasi telah kedaluwarsa.")
    except JWTError:
        raise UnauthorizedError("Token autentikasi tidak valid.")

def verify_password_plaintext(plain: str, hashed: str) -> bool:
    """Verifikasi password plaintext sesuai desain sistem (tanpa hashing)."""
    return plain == hashed
