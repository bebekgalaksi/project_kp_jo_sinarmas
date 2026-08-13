from typing import List, Optional
from datetime import date
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, desc
from sqlalchemy.orm import selectinload
from app.modules.inspeksi.models.inspeksi import InsInspeksi
from app.modules.inspeksi.repositories.base import BaseRepository

class InspeksiRepository(BaseRepository[InsInspeksi]):
    def __init__(self, db: AsyncSession):
        super().__init__(InsInspeksi, db)
        
    async def get_by_id(self, id: int) -> Optional[InsInspeksi]:
        result = await self.db.execute(
            select(InsInspeksi)
            .options(
                selectinload(InsInspeksi.user),
                selectinload(InsInspeksi.lokasi),
                selectinload(InsInspeksi.detail_emergency_lamp),
                selectinload(InsInspeksi.detail_safety_shower),
                selectinload(InsInspeksi.detail_spill_kit),
                selectinload(InsInspeksi.temuans),
                selectinload(InsInspeksi.maintenances)
            )
            .where(InsInspeksi.inspeksi_id == id)
        )
        return result.scalar_one_or_none()

    async def get_list(self, skip: int = 0, limit: int = 20, 
                      lokasi_id: Optional[int] = None, 
                      status: Optional[str] = None,
                      tanggal: Optional[date] = None,
                      jenis_inspeksi: Optional[str] = None) -> List[InsInspeksi]:
        query = select(InsInspeksi).options(
            selectinload(InsInspeksi.user),
            selectinload(InsInspeksi.lokasi)
        )
        
        conditions = []
        if lokasi_id:
            conditions.append(InsInspeksi.lokasi_id == lokasi_id)
        if status:
            conditions.append(InsInspeksi.status_inspeksi == status)
        if tanggal:
            conditions.append(InsInspeksi.tanggal == tanggal)
        if jenis_inspeksi:
            conditions.append(InsInspeksi.jenis_inspeksi == jenis_inspeksi)
            
        if conditions:
            query = query.where(and_(*conditions))
            
        query = query.order_by(desc(InsInspeksi.tanggal), desc(InsInspeksi.jam)).offset(skip).limit(limit)
        
        result = await self.db.execute(query)
        return list(result.scalars().all())
