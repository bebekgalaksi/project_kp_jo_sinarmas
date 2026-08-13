from typing import Optional, List
from sqlalchemy import select
from app.models.lokasi import Lokasi
from app.repositories.base import BaseRepository

class LokasiRepository(BaseRepository[Lokasi]):
    def __init__(self, db):
        super().__init__(Lokasi, db)

    async def get_by_id_lokasi(self, id_lokasi: str) -> Optional[Lokasi]:
        result = await self.db.execute(select(Lokasi).where(Lokasi.id_lokasi == id_lokasi))
        return result.scalars().first()

    async def get_all_lokasi(self) -> List[Lokasi]:
        result = await self.db.execute(select(Lokasi).order_by(Lokasi.lokasi_id.asc()))
        return list(result.scalars().all())
