from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.database import get_db
from app.models.lookup import Asal, Karyawan, Vendor, Pekerjaan
from app.schemas.lookup import (
    AsalResponse, KaryawanResponse, VendorResponse, PekerjaanResponse,
)
from app.dependencies.auth import get_current_user
from app.models.user import User

router = APIRouter(prefix="/lookup", tags=["Lookup / Data Master"])


@router.get("/asal", response_model=list[AsalResponse], summary="List semua asal")
async def get_asal(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Asal).order_by(Asal.nama_asal))
    return result.scalars().all()


@router.get("/karyawan", response_model=list[KaryawanResponse], summary="List tipe karyawan")
async def get_karyawan(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Karyawan).order_by(Karyawan.tipe_karyawan))
    return result.scalars().all()


@router.get("/vendor", response_model=list[VendorResponse], summary="List vendor")
async def get_vendor(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Vendor).order_by(Vendor.nama_vendor))
    return result.scalars().all()


@router.get("/pekerjaan", response_model=list[PekerjaanResponse], summary="List jenis pekerjaan")
async def get_pekerjaan(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    result = await db.execute(select(Pekerjaan).order_by(Pekerjaan.jenis_pekerjaan))
    return result.scalars().all()
