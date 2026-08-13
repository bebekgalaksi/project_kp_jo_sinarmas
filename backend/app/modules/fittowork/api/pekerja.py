from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from typing import Annotated, Optional, List
from datetime import date
from app.database.session import get_db
from app.core.deps import require_ftw_medis_or_safety
from app.modules.shared.models.user import User
from app.modules.fittowork.models.pekerja import FtwPekerja
from app.modules.fittowork.schemas.pekerja import PekerjaCreate, PekerjaUpdate, PekerjaResponse

router = APIRouter(prefix="/pekerja", tags=["FTW - Data Pekerja"])

@router.get("", response_model=List[PekerjaResponse], summary="List semua pekerja")
async def list_pekerja(
    _: Annotated[User, Depends(require_ftw_medis_or_safety)],
    db: AsyncSession = Depends(get_db),
    area_kerja: Optional[str] = Query(None),
    status_upload: Optional[str] = Query(None),
    tanggal_dari: Optional[date] = Query(None),
    tanggal_sampai: Optional[date] = Query(None),
):
    conditions = []
    if area_kerja: conditions.append(FtwPekerja.area_kerja.ilike(f"%{area_kerja}%"))
    if status_upload: conditions.append(FtwPekerja.status_upload == status_upload)
    if tanggal_dari: conditions.append(FtwPekerja.submitted_at >= tanggal_dari)
    if tanggal_sampai: conditions.append(FtwPekerja.submitted_at <= tanggal_sampai)
    q = select(FtwPekerja)
    if conditions: q = q.where(and_(*conditions))
    q = q.order_by(FtwPekerja.submitted_at.desc())
    return (await db.execute(q)).scalars().all()

@router.get("/{pekerja_id}", response_model=PekerjaResponse, summary="Detail pekerja")
async def get_pekerja(pekerja_id: int, _: Annotated[User, Depends(require_ftw_medis_or_safety)], db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(FtwPekerja).where(FtwPekerja.pekerja_id == pekerja_id))
    p = r.scalar_one_or_none()
    if not p: raise HTTPException(status.HTTP_404_NOT_FOUND, "Pekerja tidak ditemukan.")
    return p

@router.post("", response_model=PekerjaResponse, status_code=status.HTTP_201_CREATED, summary="Tambah pekerja baru")
async def create_pekerja(payload: PekerjaCreate, _: Annotated[User, Depends(require_ftw_medis_or_safety)], db: AsyncSession = Depends(get_db)):
    p = FtwPekerja(**payload.model_dump())
    db.add(p); await db.commit(); await db.refresh(p)
    return p

@router.put("/{pekerja_id}", response_model=PekerjaResponse, summary="Update data pekerja")
async def update_pekerja(pekerja_id: int, payload: PekerjaUpdate, _: Annotated[User, Depends(require_ftw_medis_or_safety)], db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(FtwPekerja).where(FtwPekerja.pekerja_id == pekerja_id))
    p = r.scalar_one_or_none()
    if not p: raise HTTPException(status.HTTP_404_NOT_FOUND, "Pekerja tidak ditemukan.")
    for k, v in payload.model_dump(exclude_unset=True).items(): setattr(p, k, v)
    await db.commit(); await db.refresh(p)
    return p

@router.delete("/{pekerja_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Hapus pekerja")
async def delete_pekerja(pekerja_id: int, _: Annotated[User, Depends(require_ftw_medis_or_safety)], db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(FtwPekerja).where(FtwPekerja.pekerja_id == pekerja_id))
    p = r.scalar_one_or_none()
    if not p: raise HTTPException(status.HTTP_404_NOT_FOUND, "Pekerja tidak ditemukan.")
    await db.delete(p); await db.commit()
