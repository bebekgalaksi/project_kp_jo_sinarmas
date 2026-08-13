from typing import Optional, List
from datetime import date
from sqlalchemy import select
from app.models.inspeksi import Inspeksi
from app.repositories.base import BaseRepository

class InspeksiRepository(BaseRepository[Inspeksi]):
    def __init__(self, db):
        super().__init__(Inspeksi, db)

    async def get_list_filter(
        self,
        page: int = 1,
        limit: int = 20,
        lokasi_id: Optional[int] = None,
        status: Optional[str] = None,
        tanggal: Optional[date] = None,
        jenis_inspeksi: Optional[str] = None
    ) -> List[Inspeksi]:
        skip = (page - 1) * limit
        query = select(Inspeksi)
        
        if lokasi_id is not None:
            query = query.where(Inspeksi.lokasi_id == lokasi_id)
        if status:
            query = query.where(Inspeksi.status_inspeksi == status)
        if tanggal:
            query = query.where(Inspeksi.tanggal == tanggal)
        if jenis_inspeksi:
            query = query.where(Inspeksi.jenis_inspeksi == jenis_inspeksi)
            
        query = query.order_by(Inspeksi.tanggal.desc(), Inspeksi.inspeksi_id.desc()).offset(skip).limit(limit)
        result = await self.db.execute(query)
        return list(result.scalars().all())

    async def get_detail(self, inspeksi_id: int) -> Optional[Inspeksi]:
        # Relasi dikonfigurasi dengan lazy="selectin", secara otomatis memuat user, lokasi, checklist, temuan, & maintenance
        query = select(Inspeksi).where(Inspeksi.inspeksi_id == inspeksi_id)
        result = await self.db.execute(query)
        return result.scalars().first()
