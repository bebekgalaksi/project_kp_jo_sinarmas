from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.user import User
from app.schemas.user import LoginRequest, TokenResponse, UserResponse
from app.dependencies.auth import create_access_token, get_current_user

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login", response_model=TokenResponse, summary="Login pengguna")
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    """
    Login dengan nama lengkap dan password.
    Password dicocokkan langsung dengan kolom password di database (plain text).
    """
    result = await db.execute(select(User).where(User.nama_lengkap == payload.nama_lengkap))
    user = result.scalar_one_or_none()

    if user is None or user.password != payload.password:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Nama lengkap atau password salah.",
        )

    token = create_access_token(data={"sub": str(user.user_id), "role": user.role})

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        user=UserResponse.model_validate(user),
    )


@router.get("/me", response_model=UserResponse, summary="Info user yang sedang login")
async def me(current_user: User = Depends(get_current_user)):
    return current_user
