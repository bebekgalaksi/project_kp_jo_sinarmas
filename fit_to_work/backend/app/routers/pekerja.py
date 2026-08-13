from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from typing import Optional
from datetime import date

from app.database import get_db
from app.models.pekerja import Pekerja
from app.models.user import User
from app.schemas.pekerja import PekerjaCreate, PekerjaUpdate, PekerjaResponse
from app.dependencies.auth import require_medis_or_safety

router = APIRouter(prefix="/pekerja", tags=["Data Pekerja"])

# ── Akses: Petugas Medis + Safety ────────────────────────────


@router.get(
    "",
    response_model=list[PekerjaResponse],
    summary="List semua pekerja",
)
async def list_pekerja(
    area_kerja: Optional[str] = Query(None, description="Filter berdasarkan area kerja"),
    status_upload: Optional[str] = Query(None, description="Filter berdasarkan status upload"),
    tanggal_dari: Optional[date] = Query(None, description="Filter dari tanggal (submitted_at)"),
    tanggal_sampai: Optional[date] = Query(None, description="Filter sampai tanggal (submitted_at)"),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_medis_or_safety),
):
    """
    Mengambil daftar semua pekerja.
    Bisa difilter berdasarkan area kerja, status upload, dan rentang tanggal.
    """
    conditions = []
    if area_kerja:
        conditions.append(Pekerja.area_kerja.ilike(f"%{area_kerja}%"))
    if status_upload:
        conditions.append(Pekerja.status_upload == status_upload)
    if tanggal_dari:
        conditions.append(Pekerja.submitted_at >= tanggal_dari)
    if tanggal_sampai:
        conditions.append(Pekerja.submitted_at <= tanggal_sampai)

    query = select(Pekerja)
    if conditions:
        query = query.where(and_(*conditions))
    query = query.order_by(Pekerja.submitted_at.desc())

    result = await db.execute(query)
    return result.scalars().all()


@router.get(
    "/{pekerja_id}",
    response_model=PekerjaResponse,
    summary="Detail satu pekerja",
)
async def get_pekerja(
    pekerja_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_medis_or_safety),
):
    result = await db.execute(select(Pekerja).where(Pekerja.pekerja_id == pekerja_id))
    pekerja = result.scalar_one_or_none()
    if not pekerja:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pekerja tidak ditemukan.")
    return pekerja


@router.post(
    "",
    response_model=PekerjaResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Tambah pekerja baru",
)
async def create_pekerja(
    payload: PekerjaCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_medis_or_safety),
):
    pekerja = Pekerja(**payload.model_dump())
    db.add(pekerja)
    await db.commit()
    await db.refresh(pekerja)
    return pekerja


@router.put(
    "/{pekerja_id}",
    response_model=PekerjaResponse,
    summary="Update data pekerja",
)
async def update_pekerja(
    pekerja_id: int,
    payload: PekerjaUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_medis_or_safety),
):
    result = await db.execute(select(Pekerja).where(Pekerja.pekerja_id == pekerja_id))
    pekerja = result.scalar_one_or_none()
    if not pekerja:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pekerja tidak ditemukan.")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(pekerja, field, value)

    await db.commit()
    await db.refresh(pekerja)
    return pekerja


@router.delete(
    "/{pekerja_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Hapus pekerja",
)
async def delete_pekerja(
    pekerja_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_medis_or_safety),
):
    result = await db.execute(select(Pekerja).where(Pekerja.pekerja_id == pekerja_id))
    pekerja = result.scalar_one_or_none()
    if not pekerja:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pekerja tidak ditemukan.")
    await db.delete(pekerja)
    await db.commit()
