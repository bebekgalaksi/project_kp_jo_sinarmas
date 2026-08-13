from typing import List, Optional
from sqlalchemy import select, text
from app.models.maintenance import Maintenance
from app.repositories.base import BaseRepository

class MaintenanceRepository(BaseRepository[Maintenance]):
    def __init__(self, db):
        super().__init__(Maintenance, db)

    async def get_all_maintenance(self, skip: int = 0, limit: int = 50) -> List[Maintenance]:
        try:
            await self.db.execute(text("ALTER TABLE maintenance ALTER COLUMN tanggal_perbaikan DROP NOT NULL;"))
            await self.db.commit()
        except Exception:
            await self.db.rollback()

        try:
            await self.db.execute(text("ALTER TABLE maintenance ALTER COLUMN waktu_perbaikan DROP NOT NULL;"))
            await self.db.commit()
        except Exception:
            await self.db.rollback()

        try:
            # Otomatis menarik seluruh inspeksi berstatus "Tidak Baik" menjadi daftar maintenance ("Belum diperbaiki") jika belum terdaftar
            sync_query = text("""
                INSERT INTO maintenance (inspeksi_id, user_id, status_maintenance, tindakan_perbaikan, nama_petugas)
                SELECT i.inspeksi_id, i.user_id, 'Belum diperbaiki', 'Belum ada tindakan perbaikan', ''
                FROM inspeksi i
                WHERE i.status_inspeksi::text ILIKE '%tidak baik%'
                  AND NOT EXISTS (
                      SELECT 1 FROM maintenance m WHERE m.inspeksi_id = i.inspeksi_id
                  );
            """)
            await self.db.execute(sync_query)
            await self.db.commit()
        except Exception as e:
            await self.db.rollback()

        query = select(Maintenance).order_by(Maintenance.maintenance_id.desc()).offset(skip).limit(limit)
        result = await self.db.execute(query)
        return list(result.scalars().all())

    async def get_by_inspeksi_id(self, inspeksi_id: int) -> List[Maintenance]:
        query = select(Maintenance).where(Maintenance.inspeksi_id == inspeksi_id)
        result = await self.db.execute(query)
        return list(result.scalars().all())

