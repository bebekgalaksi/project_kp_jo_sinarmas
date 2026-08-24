import os
import re
import uuid
import aiofiles
from typing import List, Optional, Any
from datetime import date, time
from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.inspeksi.repositories.inspeksi_repo import InspeksiRepository
from app.modules.inspeksi.repositories.checklist_repo import ChecklistRepository
from app.modules.inspeksi.repositories.temuan_repo import TemuanRepository
from app.modules.shared.repositories.user_repo import UserRepository
from app.modules.inspeksi.repositories.lokasi_repo import LokasiRepository
from app.modules.inspeksi.repositories.maintenance_repo import MaintenanceRepository
from app.core.exceptions import NotFoundError, ValidationError
from app.core.config import settings
from app.modules.inspeksi.models.inspeksi import JenisInspeksiEnum, StatusInspeksiEnum, EL_ITEMS, SS_ITEMS, SK_ITEMS
from app.modules.inspeksi.schemas.inspeksi import InspeksiCreate, InspeksiSummaryResponse, InspeksiDetailResponse
from app.modules.inspeksi.schemas.checklist import (
    EmergencyLampChecklist, EmergencyLampResponse,
    SafetyShowerChecklist, SafetyShowerResponse,
    SpillKitChecklist, SpillKitResponse
)
from app.modules.inspeksi.schemas.temuan import TemuanResponse

def secure_filename_custom(text: str) -> str:
    text = text.replace(" ", "_")
    clean = re.sub(r'(?u)[^a-zA-Z0-9_-]', '', os.path.splitext(text)[0])
    ext = os.path.splitext(text)[1]
    return f"{clean}_{uuid.uuid4().hex[:6]}{ext}"

class InspeksiService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.inspeksi_repo = InspeksiRepository(db)
        self.checklist_repo = ChecklistRepository(db)
        self.temuan_repo = TemuanRepository(db)
        self.user_repo = UserRepository(db)
        self.lokasi_repo = LokasiRepository(db)
        self.maint_repo = MaintenanceRepository(db)

    async def create_inspeksi(self, req: InspeksiCreate) -> InspeksiSummaryResponse:
        user = None
        if req.user_id:
            user = await self.user_repo.get_by_id(req.user_id)
        if not user and req.inspektor:
            user = await self.user_repo.get_by_email_or_name(req.inspektor)
        if not user:
            all_u = await self.user_repo.get_all()
            user = all_u[0] if all_u else None

        lokasi = None
        if req.lokasi_id:
            lokasi = await self.lokasi_repo.get_by_id(req.lokasi_id)
        if not lokasi and req.lokasi:
            all_l = await self.lokasi_repo.get_all_lokasi()
            for l in all_l:
                if l.nama_lokasi.lower() == req.lokasi.lower():
                    lokasi = l
                    break
            if not lokasi and all_l:
                lokasi = all_l[0]

        jenis_val = req.jenis_inspeksi
        if hasattr(jenis_val, "value"):
            jenis_val = jenis_val.value
        if not jenis_val and req.jenis:
            j = req.jenis.lower()
            if "emergency" in j or "lamp" in j:
                jenis_val = "Emergency Lamp"
            elif "shower" in j or "safety" in j:
                jenis_val = "Safety Shower"
            elif "spill" in j or "kit" in j:
                jenis_val = "Spill Kit"
        if not jenis_val:
            jenis_val = "Emergency Lamp"

        status_val = req.status_inspeksi
        if hasattr(status_val, "value"):
            status_val = status_val.value
            
        has_no = False
        if req.hasil and isinstance(req.hasil, list):
            for h in req.hasil:
                st = str(h.get("status", "")).strip().lower()
                if st in ["no", "tidak", "false", "0"]:
                    has_no = True
                    break
                    
        if has_no or str(status_val).strip().lower() in ["tidak baik", "tidak_baik", "no", "false"]:
            status_val = StatusInspeksiEnum.TIDAK_BAIK.value
        else:
            status_val = StatusInspeksiEnum.BAIK.value


        jam_val = req.jam or "00:00"
        if isinstance(jam_val, str):
            try:
                parts = [int(p) for p in jam_val.split(":") if p.isdigit()]
                while len(parts) < 2:
                    parts.append(0)
                jam_val = time(hour=parts[0], minute=parts[1], second=parts[2] if len(parts) > 2 else 0)
            except Exception:
                jam_val = time(0, 0)

        try:
            jenis_obj = JenisInspeksiEnum(jenis_val)
        except ValueError:
            jenis_obj = JenisInspeksiEnum.EMERGENCY_LAMP

        try:
            status_obj = StatusInspeksiEnum(status_val)
        except ValueError:
            status_obj = StatusInspeksiEnum.BAIK

        data = {
            "user_id": user.user_id if user else 1,
            "lokasi_id": lokasi.lokasi_id if lokasi else 1,
            "tanggal": req.tanggal or date.today(),
            "jam": jam_val,
            "jenis_inspeksi": jenis_obj,
            "status_inspeksi": status_obj
        }
        if req.inspeksi_id:
            data["inspeksi_id"] = req.inspeksi_id
        
        inspeksi = await self.inspeksi_repo.create(data)
        await self.db.flush()

        # Inisialisasi row checklist detail otomatis dan petakan dari req.hasil
        try:
            chk_data = {}
            items_mapping = []
            if jenis_val == "Emergency Lamp":
                items_mapping = EL_ITEMS
            elif jenis_val == "Safety Shower":
                items_mapping = SS_ITEMS
            elif jenis_val == "Spill Kit":
                items_mapping = SK_ITEMS

            if req.hasil and isinstance(req.hasil, list) and items_mapping:
                # Pendekatan 1: cocokkan berdasarkan index (urutan sama)
                for idx, h in enumerate(req.hasil):
                    status_val = str(h.get("status", "")).lower() == "yes"
                    if idx < len(items_mapping):
                        _, col_name = items_mapping[idx]
                        chk_data[col_name] = status_val
                    else:
                        # Fallback: cocokkan berdasarkan label pendek
                        item_str = str(h.get("item", "")).strip().lower()
                        for label, col_name in items_mapping:
                            if item_str == label.strip().lower():
                                chk_data[col_name] = status_val
                                break

            if jenis_val == "Emergency Lamp":
                await self.checklist_repo.upsert_el(inspeksi.inspeksi_id, chk_data)
            elif jenis_val == "Safety Shower":
                await self.checklist_repo.upsert_ss(inspeksi.inspeksi_id, chk_data)
            elif jenis_val == "Spill Kit":
                await self.checklist_repo.upsert_sk(inspeksi.inspeksi_id, chk_data)
        except Exception as e:
            pass

        # Commit utama untuk menyimpan data inspeksi dan checklist secara permanen
        await self.db.commit()

        # Setelah inspeksi terjamin tersimpan di PostgreSQL, kita masukkan ke maintenance jika statusnya "Tidak Baik"
        if str(inspeksi.status_inspeksi).strip().lower() in ["tidak baik", "tidak_baik", "statusinspeksienum.tidak_baik", "no"]:
            try:
                existing_m = await self.maint_repo.get_by_inspeksi_id(inspeksi.inspeksi_id)
                if not existing_m:
                    await self.maint_repo.create({
                        "inspeksi_id": inspeksi.inspeksi_id,
                        "user_id": inspeksi.user_id or 1,
                        "tanggal_perbaikan": None,
                        "status_maintenance": "Belum diperbaiki",
                        "tindakan_perbaikan": "Menunggu tindakan perbaikan atas ketidaksesuaian hasil inspeksi.",
                        "nama_petugas": ""
                    })
                    await self.db.commit()
            except Exception as ex_m:
                await self.db.rollback()

        await self.db.refresh(inspeksi)
        return InspeksiSummaryResponse.model_validate(inspeksi)

    async def _get_and_validate_inspeksi(self, inspeksi_id: int) -> Any:
        inspeksi = await self.inspeksi_repo.get_detail(inspeksi_id)
        if not inspeksi:
            raise NotFoundError(f"Inspeksi dengan ID {inspeksi_id} tidak ditemukan.")
        return inspeksi

    async def save_emergency_lamp_checklist(self, inspeksi_id: int, req: EmergencyLampChecklist) -> EmergencyLampResponse:
        inspeksi = await self._get_and_validate_inspeksi(inspeksi_id)
        if inspeksi.jenis_inspeksi != JenisInspeksiEnum.EMERGENCY_LAMP.value:
            raise ValidationError(f"Checklist ini hanya berlaku untuk inspeksi bertipe {JenisInspeksiEnum.EMERGENCY_LAMP.value}.")

        el = await self.checklist_repo.upsert_el(inspeksi_id, req.model_dump())
        await self.db.commit()
        await self.db.refresh(el)
        return EmergencyLampResponse.model_validate(el)

    async def save_safety_shower_checklist(self, inspeksi_id: int, req: SafetyShowerChecklist) -> SafetyShowerResponse:
        inspeksi = await self._get_and_validate_inspeksi(inspeksi_id)
        if inspeksi.jenis_inspeksi != JenisInspeksiEnum.SAFETY_SHOWER.value:
            raise ValidationError(f"Checklist ini hanya berlaku untuk inspeksi bertipe {JenisInspeksiEnum.SAFETY_SHOWER.value}.")

        ss = await self.checklist_repo.upsert_ss(inspeksi_id, req.model_dump())
        await self.db.commit()
        await self.db.refresh(ss)
        return SafetyShowerResponse.model_validate(ss)

    async def save_spill_kit_checklist(self, inspeksi_id: int, req: SpillKitChecklist) -> SpillKitResponse:
        inspeksi = await self._get_and_validate_inspeksi(inspeksi_id)
        if inspeksi.jenis_inspeksi != JenisInspeksiEnum.SPILL_KIT.value:
            raise ValidationError(f"Checklist ini hanya berlaku untuk inspeksi bertipe {JenisInspeksiEnum.SPILL_KIT.value}.")

        sk = await self.checklist_repo.upsert_sk(inspeksi_id, req.model_dump())
        await self.db.commit()
        await self.db.refresh(sk)
        return SpillKitResponse.model_validate(sk)

    async def add_temuan(
        self,
        inspeksi_id: int,
        variabel_inspeksi: str,
        catatan: Optional[str],
        bukti_gambar: Optional[UploadFile],
        temuan_id: Optional[int] = None
    ) -> TemuanResponse:
        inspeksi = await self._get_and_validate_inspeksi(inspeksi_id)
        if inspeksi.status_inspeksi != StatusInspeksiEnum.TIDAK_BAIK.value:
            await self.inspeksi_repo.update(inspeksi, {"status_inspeksi": StatusInspeksiEnum.TIDAK_BAIK.value})
            await self.db.flush()

        try:
            existing_m = await self.maint_repo.get_by_inspeksi_id(inspeksi_id)
            if not existing_m:
                await self.maint_repo.create({
                    "inspeksi_id": inspeksi_id,
                    "user_id": inspeksi.user_id or 1,
                    "status_maintenance": "Belum diperbaiki",
                    "tindakan_perbaikan": f"Menunggu perbaikan atas temuan: {variabel_inspeksi}",
                    "nama_petugas": ""
                })
        except Exception as ex_m2:
            pass
        
        filename = None
        if bukti_gambar and bukti_gambar.filename:
            safe_name = secure_filename_custom(bukti_gambar.filename)
            file_path = os.path.join(settings.UPLOAD_DIR, safe_name)
            async with aiofiles.open(file_path, 'wb') as out_file:
                while content := await bukti_gambar.read(1024 * 64): # Chunk reading
                    await out_file.write(content)
            filename = safe_name

        data = {
            "inspeksi_id": inspeksi_id,
            "variabel_inspeksi": variabel_inspeksi,
            "catatan": catatan,
            "bukti_gambar": filename
        }
        if temuan_id:
            data["temuan_id"] = temuan_id
        temuan = await self.temuan_repo.create(data)
        await self.db.commit()
        await self.db.refresh(temuan)
        
        res = TemuanResponse.model_validate(temuan)
        if res.bukti_gambar:
            res.bukti_gambar = f"/static/{settings.UPLOAD_DIR}/{res.bukti_gambar}"
        return res

    async def list_inspeksi(
        self,
        page: int = 1,
        limit: int = 20,
        lokasi_id: Optional[int] = None,
        status: Optional[str] = None,
        tanggal: Optional[date] = None,
        jenis_inspeksi: Optional[str] = None
    ) -> List[InspeksiSummaryResponse]:
        results = await self.inspeksi_repo.get_list_filter(
            page=page, limit=limit, lokasi_id=lokasi_id, status=status, tanggal=tanggal, jenis_inspeksi=jenis_inspeksi
        )
        return [InspeksiSummaryResponse.model_validate(i) for i in results]

    async def get_detail_inspeksi(self, inspeksi_id: int) -> InspeksiDetailResponse:
        inspeksi = await self.inspeksi_repo.get_detail(inspeksi_id)
        if not inspeksi:
            raise NotFoundError(f"Inspeksi dengan ID {inspeksi_id} tidak ditemukan.")
        
        res = InspeksiDetailResponse.model_validate(inspeksi)
        for t in res.temuans:
            if t.bukti_gambar and not t.bukti_gambar.startswith("/static/"):
                t.bukti_gambar = f"/static/{settings.UPLOAD_DIR}/{t.bukti_gambar}"
        return res

    async def delete_inspeksi(self, inspeksi_id: int) -> dict:
        inspeksi = await self.inspeksi_repo.get_by_id(inspeksi_id)
        if not inspeksi:
            raise NotFoundError(f"Inspeksi dengan ID {inspeksi_id} tidak ditemukan.")
        
        await self.inspeksi_repo.delete(inspeksi_id)
        await self.db.commit()
        return {"success": True, "message": f"Inspeksi dengan ID {inspeksi_id} berhasil dihapus."}



