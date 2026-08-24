from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from app.modules.inspeksi.models.temuan_maintenance import InsMaintenance
from app.modules.inspeksi.models.inspeksi import InsInspeksi
from app.modules.inspeksi.repositories.base import BaseRepository

class MaintenanceRepository(BaseRepository[InsMaintenance]):
    def __init__(self, db: AsyncSession):
        super().__init__(InsMaintenance, db)
        
    async def get_by_id(self, maintenance_id: int) -> Optional[InsMaintenance]:
        result = await self.db.execute(
            select(InsMaintenance)
            .options(
                selectinload(InsMaintenance.inspeksi).selectinload(InsInspeksi.lokasi),
                selectinload(InsMaintenance.inspeksi).selectinload(InsInspeksi.temuans),
                selectinload(InsMaintenance.user)
            )
            .where(InsMaintenance.maintenance_id == maintenance_id)
        )
        return result.scalar_one_or_none()

    async def get_by_inspeksi_id(self, inspeksi_id: int) -> List[InsMaintenance]:
        result = await self.db.execute(
            select(InsMaintenance)
            .options(
                selectinload(InsMaintenance.inspeksi).selectinload(InsInspeksi.lokasi),
                selectinload(InsMaintenance.inspeksi).selectinload(InsInspeksi.temuans),
                selectinload(InsMaintenance.user)
            )
            .where(InsMaintenance.inspeksi_id == inspeksi_id)
        )
        return list(result.scalars().all())

    async def get_all_maintenance(self, skip: int = 0, limit: int = 50) -> List[InsMaintenance]:
        return await self.get_all_with_relations(skip=skip, limit=limit)

    async def get_all_with_relations(self, skip: int = 0, limit: int = 50) -> List[InsMaintenance]:
        result = await self.db.execute(
            select(InsMaintenance)
            .options(
                selectinload(InsMaintenance.inspeksi).selectinload(InsInspeksi.lokasi),
                selectinload(InsMaintenance.inspeksi).selectinload(InsInspeksi.temuans),
                selectinload(InsMaintenance.user)
            )
            .order_by(InsMaintenance.maintenance_id.desc())
            .offset(skip)
            .limit(limit)
        )
        return list(result.scalars().all())
