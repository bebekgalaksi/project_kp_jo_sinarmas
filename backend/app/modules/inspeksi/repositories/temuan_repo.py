from typing import List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.modules.inspeksi.models.temuan_maintenance import InsInspeksiTemuan
from app.modules.inspeksi.repositories.base import BaseRepository

class TemuanRepository(BaseRepository[InsInspeksiTemuan]):
    def __init__(self, db: AsyncSession):
        super().__init__(InsInspeksiTemuan, db)
        
    async def get_by_inspeksi_id(self, inspeksi_id: int) -> List[InsInspeksiTemuan]:
        result = await self.db.execute(
            select(InsInspeksiTemuan).where(InsInspeksiTemuan.inspeksi_id == inspeksi_id)
        )
        return list(result.scalars().all())
