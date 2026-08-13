from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.kesehatan import Kesehatan
from app.models.user import User
from app.schemas.kesehatan import KesehatanCreate, KesehatanUpdate, KesehatanResponse
from app.dependencies.auth import require_petugas_medis

router = APIRouter(prefix="/kesehatan", tags=["Data Kesehatan Pekerja"])

# ── Akses: Petugas Medis saja ────────────────────────────────


@router.get(
    "",
    response_model=list[KesehatanResponse],
    summary="List semua data kesehatan",
)
async def list_kesehatan(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_petugas_medis),
):
    result = await db.execute(select(Kesehatan).order_by(Kesehatan.kesehatan_id.desc()))
    return result.scalars().all()


@router.get(
    "/{kesehatan_id}",
    response_model=KesehatanResponse,
    summary="Detail satu rekaman kesehatan",
)
async def get_kesehatan(
    kesehatan_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_petugas_medis),
):
    result = await db.execute(select(Kesehatan).where(Kesehatan.kesehatan_id == kesehatan_id))
    kes = result.scalar_one_or_none()
    if not kes:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Data kesehatan tidak ditemukan.")
    return kes


@router.get(
    "/pekerja/{pekerja_id}",
    response_model=list[KesehatanResponse],
    summary="Semua data kesehatan milik satu pekerja",
)
async def get_kesehatan_by_pekerja(
    pekerja_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_petugas_medis),
):
    result = await db.execute(
        select(Kesehatan)
        .where(Kesehatan.pekerja_id == pekerja_id)
        .order_by(Kesehatan.kesehatan_id.desc())
    )
    return result.scalars().all()


@router.post(
    "",
    response_model=KesehatanResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Input data kesehatan baru",
)
async def create_kesehatan(
    payload: KesehatanCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_petugas_medis),
):
    kes = Kesehatan(**payload.model_dump())
    # Otomatis isi nama petugas dari user yang login jika tidak diisi
    if not kes.petugas_medis:
        kes.petugas_medis = current_user.nama_lengkap
    db.add(kes)
    await db.commit()
    await db.refresh(kes)
    return kes


@router.put(
    "/{kesehatan_id}",
    response_model=KesehatanResponse,
    summary="Update data kesehatan",
)
async def update_kesehatan(
    kesehatan_id: int,
    payload: KesehatanUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_petugas_medis),
):
    result = await db.execute(select(Kesehatan).where(Kesehatan.kesehatan_id == kesehatan_id))
    kes = result.scalar_one_or_none()
    if not kes:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Data kesehatan tidak ditemukan.")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(kes, field, value)

    await db.commit()
    await db.refresh(kes)
    return kes


@router.delete(
    "/{kesehatan_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Hapus data kesehatan",
)
async def delete_kesehatan(
    kesehatan_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_petugas_medis),
):
    result = await db.execute(select(Kesehatan).where(Kesehatan.kesehatan_id == kesehatan_id))
    kes = result.scalar_one_or_none()
    if not kes:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Data kesehatan tidak ditemukan.")
    await db.delete(kes)
    await db.commit()
