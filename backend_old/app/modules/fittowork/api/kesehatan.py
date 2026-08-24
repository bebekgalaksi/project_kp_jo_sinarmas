from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Annotated, List
from app.database.session import get_db
from app.core.deps import require_ftw_petugas_medis
from app.modules.shared.models.user import User
from app.modules.fittowork.models.pekerja import FtwKesehatan
from app.modules.fittowork.schemas.pekerja import KesehatanCreate, KesehatanUpdate, KesehatanResponse

router = APIRouter(prefix="/kesehatan", tags=["FTW - Data Kesehatan Pekerja"])

@router.get("", response_model=List[KesehatanResponse], summary="List semua data kesehatan")
async def list_kesehatan(_: Annotated[User, Depends(require_ftw_petugas_medis)], db: AsyncSession = Depends(get_db)):
    return (await db.execute(select(FtwKesehatan).order_by(FtwKesehatan.kesehatan_id.desc()))).scalars().all()

@router.get("/pekerja/{pekerja_id}", response_model=List[KesehatanResponse], summary="Data kesehatan per pekerja")
async def get_by_pekerja(pekerja_id: int, _: Annotated[User, Depends(require_ftw_petugas_medis)], db: AsyncSession = Depends(get_db)):
    return (await db.execute(select(FtwKesehatan).where(FtwKesehatan.pekerja_id == pekerja_id).order_by(FtwKesehatan.kesehatan_id.desc()))).scalars().all()

@router.get("/{kesehatan_id}", response_model=KesehatanResponse, summary="Detail data kesehatan")
async def get_kesehatan(kesehatan_id: int, _: Annotated[User, Depends(require_ftw_petugas_medis)], db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(FtwKesehatan).where(FtwKesehatan.kesehatan_id == kesehatan_id))
    k = r.scalar_one_or_none()
    if not k: raise HTTPException(status.HTTP_404_NOT_FOUND, "Data kesehatan tidak ditemukan.")
    return k

@router.post("", response_model=KesehatanResponse, status_code=status.HTTP_201_CREATED, summary="Input data kesehatan baru")
async def create_kesehatan(payload: KesehatanCreate, current_user: Annotated[User, Depends(require_ftw_petugas_medis)], db: AsyncSession = Depends(get_db)):
    k = FtwKesehatan(**payload.model_dump())
    if not k.petugas_medis: k.petugas_medis = current_user.nama_lengkap
    db.add(k); await db.commit(); await db.refresh(k)
    return k

@router.put("/{kesehatan_id}", response_model=KesehatanResponse, summary="Update data kesehatan")
async def update_kesehatan(kesehatan_id: int, payload: KesehatanUpdate, _: Annotated[User, Depends(require_ftw_petugas_medis)], db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(FtwKesehatan).where(FtwKesehatan.kesehatan_id == kesehatan_id))
    k = r.scalar_one_or_none()
    if not k: raise HTTPException(status.HTTP_404_NOT_FOUND, "Data kesehatan tidak ditemukan.")
    for field, value in payload.model_dump(exclude_unset=True).items(): setattr(k, field, value)
    await db.commit(); await db.refresh(k)
    return k

@router.delete("/{kesehatan_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Hapus data kesehatan")
async def delete_kesehatan(kesehatan_id: int, _: Annotated[User, Depends(require_ftw_petugas_medis)], db: AsyncSession = Depends(get_db)):
    r = await db.execute(select(FtwKesehatan).where(FtwKesehatan.kesehatan_id == kesehatan_id))
    k = r.scalar_one_or_none()
    if not k: raise HTTPException(status.HTTP_404_NOT_FOUND, "Data kesehatan tidak ditemukan.")
    await db.delete(k); await db.commit()
