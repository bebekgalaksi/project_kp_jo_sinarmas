from pydantic import BaseModel, ConfigDict, Field, field_validator
from typing import Optional, List, Union
from datetime import date, time
from app.modules.inspeksi.models.inspeksi import JenisInspeksiEnum, StatusInspeksiEnum
from app.modules.shared.schemas.user import UserResponseSimple as UserResponse # Use simple schema to avoid circular deps or big payloads
from app.modules.inspeksi.schemas.lokasi import LokasiResponse
from app.modules.inspeksi.schemas.checklist import EmergencyLampResponse, SafetyShowerResponse, SpillKitResponse
from app.modules.inspeksi.schemas.temuan import TemuanResponse
from app.modules.inspeksi.schemas.maintenance import MaintenanceResponse

class InspeksiCreate(BaseModel):
    inspeksi_id: Optional[int] = None
    user_id: Optional[int] = None
    inspektor: Optional[str] = None
    lokasi_id: Optional[int] = None
    lokasi: Optional[str] = None
    tanggal: Optional[date] = None
    jam: Optional[str] = "00:00"
    jenis_inspeksi: Optional[Union[JenisInspeksiEnum, str]] = None
    jenis: Optional[str] = None
    status_inspeksi: Optional[Union[StatusInspeksiEnum, str]] = StatusInspeksiEnum.BAIK
    hasil: Optional[List[dict]] = None
    submitted_at: Optional[str] = None

    @field_validator("jam", mode="before")
    @classmethod
    def convert_jam_create(cls, v: Union[str, time, None]) -> Optional[str]:
        if v is None: return "00:00"
        if hasattr(v, "strftime"): return v.strftime("%H:%M")
        return str(v)

class InspeksiSummaryResponse(BaseModel):
    inspeksi_id: int
    user_id: int
    lokasi_id: int
    tanggal: date
    jam: str
    jenis_inspeksi: str
    status_inspeksi: str
    nama_lokasi: Optional[str] = None
    nama_inspektor: Optional[str] = None
    jenis: Optional[str] = None
    hasil: Optional[List[dict]] = []
    
    @field_validator("jam", mode="before")
    @classmethod
    def convert_jam_response(cls, v: Union[str, time, None]) -> str:
        if v is None: return ""
        if hasattr(v, "strftime"): return v.strftime("%H:%M:%S") if getattr(v, "second", 0) != 0 else v.strftime("%H:%M")
        return str(v)
    
    model_config = ConfigDict(from_attributes=True)

class InspeksiDetailResponse(InspeksiSummaryResponse):
    user: Optional[UserResponse] = None
    lokasi: Optional[LokasiResponse] = None
    detail_emergency_lamp: Optional[EmergencyLampResponse] = None
    detail_safety_shower: Optional[SafetyShowerResponse] = None
    detail_spill_kit: Optional[SpillKitResponse] = None
    temuans: List[TemuanResponse] = []
    maintenances: List[MaintenanceResponse] = []
    
    model_config = ConfigDict(from_attributes=True)

class InspeksiListResponse(BaseModel):
    data: List[InspeksiSummaryResponse]
