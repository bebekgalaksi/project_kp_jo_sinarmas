from typing import Optional, Any
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.checklist import DetailEmergencyLamp, DetailSafetyShower, DetailSpillKit
from app.repositories.base import BaseRepository

class ChecklistRepository:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.el_repo = BaseRepository(DetailEmergencyLamp, db)
        self.ss_repo = BaseRepository(DetailSafetyShower, db)
        self.sk_repo = BaseRepository(DetailSpillKit, db)

    async def get_el_by_inspeksi(self, inspeksi_id: int) -> Optional[DetailEmergencyLamp]:
        res = await self.db.execute(select(DetailEmergencyLamp).where(DetailEmergencyLamp.inspeksi_id == inspeksi_id))
        return res.scalars().first()

    async def upsert_el(self, inspeksi_id: int, data: dict[str, Any]) -> DetailEmergencyLamp:
        existing = await self.get_el_by_inspeksi(inspeksi_id)
        if existing:
            return await self.el_repo.update(existing, data)
        data["inspeksi_id"] = inspeksi_id
        return await self.el_repo.create(data)

    async def get_ss_by_inspeksi(self, inspeksi_id: int) -> Optional[DetailSafetyShower]:
        res = await self.db.execute(select(DetailSafetyShower).where(DetailSafetyShower.inspeksi_id == inspeksi_id))
        return res.scalars().first()

    async def upsert_ss(self, inspeksi_id: int, data: dict[str, Any]) -> DetailSafetyShower:
        existing = await self.get_ss_by_inspeksi(inspeksi_id)
        if existing:
            return await self.ss_repo.update(existing, data)
        data["inspeksi_id"] = inspeksi_id
        return await self.ss_repo.create(data)

    async def get_sk_by_inspeksi(self, inspeksi_id: int) -> Optional[DetailSpillKit]:
        res = await self.db.execute(select(DetailSpillKit).where(DetailSpillKit.inspeksi_id == inspeksi_id))
        return res.scalars().first()

    async def upsert_sk(self, inspeksi_id: int, data: dict[str, Any]) -> DetailSpillKit:
        existing = await self.get_sk_by_inspeksi(inspeksi_id)
        if existing:
            return await self.sk_repo.update(existing, data)
        data["inspeksi_id"] = inspeksi_id
        return await self.sk_repo.create(data)
