from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.modules.inspeksi.models.inspeksi import InsLokasi
from app.modules.inspeksi.repositories.base import BaseRepository

class LokasiRepository(BaseRepository[InsLokasi]):
    def __init__(self, db: AsyncSession):
        super().__init__(InsLokasi, db)
    
    async def get_by_id(self, id: int) -> Optional[InsLokasi]:
        result = await self.db.execute(select(InsLokasi).where(InsLokasi.lokasi_id == id))
        return result.scalar_one_or_none()
        
    async def get_all_lokasi(self) -> List[InsLokasi]:
        result = await self.db.execute(select(InsLokasi).order_by(InsLokasi.lokasi_id.asc()))
        return list(result.scalars().all())

    async def get_all_order_by_nama(self, skip: int = 0, limit: int = 100) -> List[InsLokasi]:
        result = await self.db.execute(
            select(InsLokasi).order_by(InsLokasi.nama_lokasi).offset(skip).limit(limit)
        )
        return list(result.scalars().all())
