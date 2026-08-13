from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List

from app.database import get_db
from app.models.user import User
from app.schemas.user import UserCreate, UserUpdate, UserResponse
from app.dependencies.auth import require_master

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get("", response_model=List[UserResponse], summary="Daftar semua user")
async def list_users(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_master),
):
    result = await db.execute(select(User).order_by(User.user_id))
    return result.scalars().all()


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED, summary="Tambah user baru")
async def create_user(
    payload: UserCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_master),
):
    # Cek duplikat email
    existing = await db.execute(select(User).where(User.email == payload.email))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email sudah digunakan oleh user lain.",
        )

    new_user = User(
        nama_lengkap=payload.nama_lengkap,
        email=payload.email,
        password=payload.password,
        role=payload.role,
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)
    return new_user


@router.put("/{user_id}", response_model=UserResponse, summary="Update data user")
async def update_user(
    user_id: int,
    payload: UserUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_master),
):
    result = await db.execute(select(User).where(User.user_id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User tidak ditemukan.")

    if payload.nama_lengkap is not None:
        user.nama_lengkap = payload.nama_lengkap
    if payload.email is not None:
        user.email = payload.email
    if payload.password:  # hanya update jika tidak kosong
        user.password = payload.password
    if payload.role is not None:
        user.role = payload.role

    await db.commit()
    await db.refresh(user)
    return user


@router.delete("/{user_id}", summary="Hapus user")
async def delete_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_master),
):
    if current_user.user_id == user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tidak dapat menghapus akun Anda sendiri.",
        )

    result = await db.execute(select(User).where(User.user_id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User tidak ditemukan.")

    await db.delete(user)
    await db.commit()
    return {"detail": "User berhasil dihapus."}
