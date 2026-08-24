from typing import List
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.inspeksi.repositories.lokasi_repo import LokasiRepository
from app.core.exceptions import NotFoundError
from app.modules.inspeksi.schemas.lokasi import LokasiCreate, LokasiUpdate, LokasiResponse

class LokasiService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.lokasi_repo = LokasiRepository(db)

    async def get_all_lokasi(self) -> List[LokasiResponse]:
        lokasis = await self.lokasi_repo.get_all_lokasi()
        return [LokasiResponse.model_validate(l) for l in lokasis]

    async def get_lokasi_by_id(self, lokasi_id: int) -> LokasiResponse:
        lokasi = await self.lokasi_repo.get_by_id(lokasi_id)
        if not lokasi:
            raise NotFoundError(f"Lokasi dengan ID {lokasi_id} tidak ditemukan.")
        return LokasiResponse.model_validate(lokasi)

    async def get_daftar_lokasi(self) -> List[LokasiResponse]:
        lokasis = await self.lokasi_repo.get_all_lokasi()
        return [LokasiResponse.model_validate(l) for l in lokasis]

    async def create_lokasi(self, req: LokasiCreate) -> LokasiResponse:
        data = req.model_dump()
        data["id_lokasi"] = str(data.get("id_lokasi") or "0")
        lokasi = await self.lokasi_repo.create(data)
        await self.db.commit()
        await self.db.refresh(lokasi)
        return LokasiResponse.model_validate(lokasi)

    async def update_lokasi(self, lokasi_id: int, req: LokasiUpdate) -> LokasiResponse:
        lokasi = await self.lokasi_repo.get_by_id(lokasi_id)
        if not lokasi:
            raise NotFoundError(f"Lokasi dengan ID {lokasi_id} tidak ditemukan.")
        
        data = req.model_dump(exclude_unset=True)
        if "id_lokasi" in data and data["id_lokasi"] is not None:
            data["id_lokasi"] = str(data["id_lokasi"])
            
        updated = await self.lokasi_repo.update(lokasi, data)
        await self.db.commit()
        await self.db.refresh(updated)
        return LokasiResponse.model_validate(updated)

    async def delete_lokasi(self, lokasi_id: int) -> dict:
        lokasi = await self.lokasi_repo.get_by_id(lokasi_id)
        if not lokasi:
            raise NotFoundError(f"Lokasi dengan ID {lokasi_id} tidak ditemukan.")
            
        await self.lokasi_repo.delete(lokasi_id)
        await self.db.commit()
        return {"success": True, "message": f"Lokasi dengan ID {lokasi_id} berhasil dihapus."}

