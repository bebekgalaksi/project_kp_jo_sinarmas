from typing import List
from sqlalchemy import select
from app.models.temuan import InspeksiTemuan
from app.repositories.base import BaseRepository

class TemuanRepository(BaseRepository[InspeksiTemuan]):
    def __init__(self, db):
        super().__init__(InspeksiTemuan, db)

    async def get_by_inspeksi_id(self, inspeksi_id: int) -> List[InspeksiTemuan]:
        query = select(InspeksiTemuan).where(InspeksiTemuan.inspeksi_id == inspeksi_id).order_by(InspeksiTemuan.temuan_id.asc())
        result = await self.db.execute(query)
        return list(result.scalars().all())
