from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.database.session import get_db
from app.core.deps import require_ftw_access
from app.modules.shared.models.user import User
from app.modules.fittowork.models.lookup import FtwAsal, FtwKaryawan, FtwVendor, FtwPekerjaan
from app.modules.fittowork.schemas.lookup import AsalResponse, KaryawanResponse, VendorResponse, PekerjaanResponse
from typing import Annotated, List

router = APIRouter(prefix="/lookup", tags=["FTW - Data Master/Lookup"])

@router.get("/asal", response_model=List[AsalResponse], summary="List semua asal pekerja")
async def get_asal(_: Annotated[User, Depends(require_ftw_access)], db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(FtwAsal).order_by(FtwAsal.nama_asal))
    return result.scalars().all()

@router.get("/karyawan", response_model=List[KaryawanResponse], summary="List tipe karyawan")
async def get_karyawan(_: Annotated[User, Depends(require_ftw_access)], db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(FtwKaryawan).order_by(FtwKaryawan.tipe_karyawan))
    return result.scalars().all()

@router.get("/vendor", response_model=List[VendorResponse], summary="List vendor")
async def get_vendor(_: Annotated[User, Depends(require_ftw_access)], db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(FtwVendor).order_by(FtwVendor.nama_vendor))
    return result.scalars().all()

@router.get("/pekerjaan", response_model=List[PekerjaanResponse], summary="List jenis pekerjaan")
async def get_pekerjaan(_: Annotated[User, Depends(require_ftw_access)], db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(FtwPekerjaan).order_by(FtwPekerjaan.jenis_pekerjaan))
    return result.scalars().all()
