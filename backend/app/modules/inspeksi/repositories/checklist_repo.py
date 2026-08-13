from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.modules.inspeksi.models.checklist import InsDetailEmergencyLamp, InsDetailSafetyShower, InsDetailSpillKit
from app.modules.inspeksi.repositories.base import BaseRepository

class EmergencyLampRepository(BaseRepository[InsDetailEmergencyLamp]):
    def __init__(self, db: AsyncSession):
        super().__init__(InsDetailEmergencyLamp, db)
        
    async def get_by_inspeksi_id(self, inspeksi_id: int) -> Optional[InsDetailEmergencyLamp]:
        result = await self.db.execute(select(InsDetailEmergencyLamp).where(InsDetailEmergencyLamp.inspeksi_id == inspeksi_id))
        return result.scalar_one_or_none()

class SafetyShowerRepository(BaseRepository[InsDetailSafetyShower]):
    def __init__(self, db: AsyncSession):
        super().__init__(InsDetailSafetyShower, db)
        
    async def get_by_inspeksi_id(self, inspeksi_id: int) -> Optional[InsDetailSafetyShower]:
        result = await self.db.execute(select(InsDetailSafetyShower).where(InsDetailSafetyShower.inspeksi_id == inspeksi_id))
        return result.scalar_one_or_none()

class SpillKitRepository(BaseRepository[InsDetailSpillKit]):
    def __init__(self, db: AsyncSession):
        super().__init__(InsDetailSpillKit, db)
        
    async def get_by_inspeksi_id(self, inspeksi_id: int) -> Optional[InsDetailSpillKit]:
        result = await self.db.execute(select(InsDetailSpillKit).where(InsDetailSpillKit.inspeksi_id == inspeksi_id))
        return result.scalar_one_or_none()

class ChecklistRepository:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.el_repo = EmergencyLampRepository(db)
        self.ss_repo = SafetyShowerRepository(db)
        self.sk_repo = SpillKitRepository(db)

    async def upsert_el(self, inspeksi_id: int, data: dict):
        existing = await self.el_repo.get_by_inspeksi_id(inspeksi_id)
        if existing:
            return await self.el_repo.update(existing, data)
        data['inspeksi_id'] = inspeksi_id
        return await self.el_repo.create(data)

    async def upsert_ss(self, inspeksi_id: int, data: dict):
        existing = await self.ss_repo.get_by_inspeksi_id(inspeksi_id)
        if existing:
            return await self.ss_repo.update(existing, data)
        data['inspeksi_id'] = inspeksi_id
        return await self.ss_repo.create(data)

    async def upsert_sk(self, inspeksi_id: int, data: dict):
        existing = await self.sk_repo.get_by_inspeksi_id(inspeksi_id)
        if existing:
            return await self.sk_repo.update(existing, data)
        data['inspeksi_id'] = inspeksi_id
        return await self.sk_repo.create(data)
