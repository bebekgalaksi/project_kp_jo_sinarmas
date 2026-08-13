import os
import re
import uuid
import aiofiles
from typing import List, Union
from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.inspeksi.repositories.maintenance_repo import MaintenanceRepository
from app.modules.inspeksi.repositories.inspeksi_repo import InspeksiRepository
from app.modules.shared.repositories.user_repo import UserRepository
from app.core.exceptions import NotFoundError, ValidationError
from app.core.config import settings
from app.modules.inspeksi.models.temuan_maintenance import StatusMaintenanceEnum
from app.modules.inspeksi.schemas.maintenance import MaintenanceCreate, MaintenanceUpdate, MaintenanceStatusUpdate, MaintenanceResponse

def secure_filename_custom(text: str) -> str:
    text = text.replace(" ", "_")
    clean = re.sub(r'(?u)[^a-zA-Z0-9_-]', '', os.path.splitext(text)[0])
    ext = os.path.splitext(text)[1]
    return f"{clean}_{uuid.uuid4().hex[:6]}{ext}"

def _parse_status_maintenance(val: Union[str, StatusMaintenanceEnum, None]) -> str:
    val_str = val.value if hasattr(val, "value") else str(val or "Belum diperbaiki")
    if val_str.lower() in ("selesai", "sudah diperbaiki", "sudah_diperbaiki", "sudah"):
        return StatusMaintenanceEnum.SUDAH_DIPERBAIKI.value
    return StatusMaintenanceEnum.BELUM_DIPERBAIKI.value

class MaintenanceService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.maint_repo = MaintenanceRepository(db)
        self.inspeksi_repo = InspeksiRepository(db)
        self.user_repo = UserRepository(db)

    async def get_daftar_maintenance(self, skip: int = 0, limit: int = 50) -> List[MaintenanceResponse]:
        results = await self.maint_repo.get_all_maintenance(skip=skip, limit=limit)
        return [MaintenanceResponse.model_validate(m) for m in results]

    async def get_detail_maintenance(self, maintenance_id: int) -> MaintenanceResponse:
        maint = await self.maint_repo.get_by_id(maintenance_id)
        if not maint:
            raise NotFoundError(f"Maintenance dengan ID {maintenance_id} tidak ditemukan.")
        return MaintenanceResponse.model_validate(maint)

    async def create_maintenance_from_inspeksi(self, inspeksi_id: int, req: MaintenanceCreate) -> MaintenanceResponse:
        inspeksi = await self.inspeksi_repo.get_by_id(inspeksi_id)
        if not inspeksi:
            raise NotFoundError(f"Inspeksi dengan ID {inspeksi_id} tidak ditemukan.")
            
        user = await self.user_repo.get_by_id(req.user_id or 1)
        if not user:
            all_u = await self.user_repo.get_all()
            user_id_val = all_u[0].user_id if all_u else 1
        else:
            user_id_val = req.user_id

        data = req.model_dump(exclude={"inspeksi_id"})
        data["inspeksi_id"] = inspeksi_id
        data["user_id"] = user_id_val
        data["status_maintenance"] = _parse_status_maintenance(req.status_maintenance)
        
        maint = await self.maint_repo.create(data)
        await self.db.commit()
        await self.db.refresh(maint)
        return MaintenanceResponse.model_validate(maint)

    async def create_maintenance(self, req: MaintenanceCreate) -> MaintenanceResponse:
        if not req.inspeksi_id:
            raise ValidationError("ID Inspeksi wajib disertakan untuk membuat maintenance.")
        return await self.create_maintenance_from_inspeksi(req.inspeksi_id, req)

    async def update_maintenance(self, maintenance_id: int, req: MaintenanceUpdate) -> MaintenanceResponse:
        maint = await self.maint_repo.get_by_id(maintenance_id)
        if not maint:
            raise NotFoundError(f"Maintenance dengan ID {maintenance_id} tidak ditemukan.")

        data = req.model_dump(exclude_unset=True)
        if "status_maintenance" in data and data["status_maintenance"] is not None:
            data["status_maintenance"] = _parse_status_maintenance(data["status_maintenance"])

        updated = await self.maint_repo.update(maint, data)
        await self.db.commit()
        await self.db.refresh(updated)
        return MaintenanceResponse.model_validate(updated)

    async def patch_status_maintenance(self, maintenance_id: int, req: MaintenanceStatusUpdate) -> MaintenanceResponse:
        maint = await self.maint_repo.get_by_id(maintenance_id)
        if not maint:
            raise NotFoundError(f"Maintenance dengan ID {maintenance_id} tidak ditemukan.")

        data = {"status_maintenance": _parse_status_maintenance(req.status_maintenance)}
        updated = await self.maint_repo.update(maint, data)
        await self.db.commit()
        await self.db.refresh(updated)
        return MaintenanceResponse.model_validate(updated)

    async def upload_gambar(self, maintenance_id: int, file: UploadFile) -> MaintenanceResponse:
        maint = await self.maint_repo.get_by_id(maintenance_id)
        if not maint:
            raise NotFoundError(f"Maintenance dengan ID {maintenance_id} tidak ditemukan.")
        if not file or not file.filename:
            raise ValidationError("File gambar tidak valid.")

        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        safe_name = secure_filename_custom(file.filename)
        file_path = os.path.join(settings.UPLOAD_DIR, safe_name)
        async with aiofiles.open(file_path, 'wb') as out_file:
            while content := await file.read(1024 * 64):
                await out_file.write(content)

        updated = await self.maint_repo.update(maint, {"hasil_gambar": safe_name})
        await self.db.commit()
        await self.db.refresh(updated)
        return MaintenanceResponse.model_validate(updated)

    async def delete_maintenance(self, maintenance_id: int) -> dict:
        maint = await self.maint_repo.get_by_id(maintenance_id)
        if not maint:
            raise NotFoundError(f"Maintenance dengan ID {maintenance_id} tidak ditemukan.")
            
        await self.maint_repo.delete(maintenance_id)
        await self.db.commit()
        return {"success": True, "message": f"Maintenance dengan ID {maintenance_id} berhasil dihapus."}


