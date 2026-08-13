from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.config import settings
from app.database import get_db
from app.models.user import User

bearer_scheme = HTTPBearer()


# ── JWT Utils ─────────────────────────────────────────────────

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token sudah kadaluarsa. Silakan login ulang.",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token tidak valid.",
        )


# ── Base Dependency ───────────────────────────────────────────

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    payload = decode_token(credentials.credentials)
    user_id: int = payload.get("sub")
    if user_id is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token tidak valid.")

    result = await db.execute(select(User).where(User.user_id == int(user_id)))
    user = result.scalar_one_or_none()
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User tidak ditemukan.")
    return user


# ── Role-Based Dependencies ───────────────────────────────────

def _check_role(user: User, allowed_roles: list[str]) -> User:
    if user.role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Akses ditolak. Role '{user.role}' tidak diizinkan untuk fitur ini.",
        )
    return user


async def require_petugas_medis(current_user: User = Depends(get_current_user)) -> User:
    """Hanya Petugas Medis (+ Master)."""
    return _check_role(current_user, ["petugas_medis", "master"])


async def require_ehfs(current_user: User = Depends(get_current_user)) -> User:
    """Hanya EHFS (+ Master)."""
    return _check_role(current_user, ["ehfs", "master"])


async def require_safety(current_user: User = Depends(get_current_user)) -> User:
    """Hanya Safety (+ Master)."""
    return _check_role(current_user, ["safety", "master"])


async def require_medis_or_safety(current_user: User = Depends(get_current_user)) -> User:
    """Petugas Medis + Safety + Master — untuk fitur Data Pekerja."""
    return _check_role(current_user, ["petugas_medis", "safety", "master"])


async def require_medis_or_ehfs(current_user: User = Depends(get_current_user)) -> User:
    """Petugas Medis + EHFS + Master — untuk fitur Rekap Kondisi."""
    return _check_role(current_user, ["petugas_medis", "ehfs", "master"])


async def require_master(current_user: User = Depends(get_current_user)) -> User:
    """Hanya Master — untuk fitur Kelola Pengguna."""
    return _check_role(current_user, ["master"])
