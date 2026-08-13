from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional
import jwt
from app.core.config import settings
from app.core.exceptions import UnauthorizedError

def create_access_token(subject: str | Any, expires_delta: Optional[timedelta] = None) -> str:
    """
    Membuat token JWT dengan waktu kedaluwarsa standar.
    """
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode = {"exp": expire, "sub": str(subject)}
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

def verify_access_token(token: str) -> Dict[str, Any]:
    """
    Memverifikasi dan mendekode token JWT.
    """
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise UnauthorizedError("Token autentikasi telah kedaluwarsa.")
    except jwt.InvalidTokenError:
        raise UnauthorizedError("Token autentikasi tidak valid.")

def verify_password_plaintext(plain_password: str, db_password: str) -> bool:
    """
    Verifikasi password langsung tanpa enkripsi/hashing (plaintext match)
    sesuai instruksi agar cocok dengan data eksisting di database.
    """
    return plain_password == db_password
