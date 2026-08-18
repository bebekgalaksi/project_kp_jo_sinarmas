from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.database.session import get_db
from app.modules.inspeksi.services.inspeksi_service import InspeksiService
from app.modules.inspeksi.services.maintenance_service import MaintenanceService
from app.modules.inspeksi.services.lokasi_service import LokasiService

def get_inspeksi_service(db: AsyncSession = Depends(get_db)) -> InspeksiService:
    return InspeksiService(db)

def get_maintenance_service(db: AsyncSession = Depends(get_db)) -> MaintenanceService:
    return MaintenanceService(db)

def get_lokasi_service(db: AsyncSession = Depends(get_db)) -> LokasiService:
    return LokasiService(db)
