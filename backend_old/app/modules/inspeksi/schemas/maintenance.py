from pydantic import BaseModel, ConfigDict, Field, field_validator
from typing import Optional, List, Union
from datetime import date
from app.modules.inspeksi.models.temuan_maintenance import StatusMaintenanceEnum
from app.modules.shared.schemas.user import UserResponse

class MaintenanceCreate(BaseModel):
    inspeksi_id: Optional[int] = None
    user_id: Optional[int] = Field(None, description="ID user (teknisi) yang bertanggung jawab atas maintenance")
    tanggal_perbaikan: Optional[date] = None
    waktu_perbaikan: Optional[str] = None
    tindakan_perbaikan: Optional[str] = None
    hasil_gambar: Optional[str] = None
    nama_petugas: Optional[str] = None
    status_maintenance: Optional[Union[StatusMaintenanceEnum, str]] = StatusMaintenanceEnum.BELUM_DIPERBAIKI

class MaintenanceUpdate(BaseModel):
    tanggal_perbaikan: Optional[date] = None
    waktu_perbaikan: Optional[str] = None
    tindakan_perbaikan: Optional[str] = None
    hasil_gambar: Optional[str] = None
    nama_petugas: Optional[str] = None
    status_maintenance: Optional[Union[StatusMaintenanceEnum, str]] = None

class MaintenanceStatusUpdate(BaseModel):
    status_maintenance: Union[StatusMaintenanceEnum, str]

class MaintenanceResponse(BaseModel):
    maintenance_id: int
    inspeksi_id: int
    user_id: int
    tanggal_perbaikan: Optional[date] = None
    waktu_perbaikan: Optional[str] = None
    tindakan_perbaikan: Optional[str] = None
    hasil_gambar: Optional[str] = None
    nama_petugas: Optional[str] = None
    status_maintenance: str
    user: Optional[UserResponse] = None
    nama_teknisi: Optional[str] = None
    nama_petugas_maintenance: Optional[str] = None
    tanggal_maintenance: Optional[date] = None
    waktu_maintenance: Optional[str] = None
    tindakan_maintenance: Optional[str] = None
    hasil_maintenance_gambar: Optional[str] = None
    tanggal_inspeksi: Optional[date] = None
    nama_lokasi: Optional[str] = None
    jenis_inspeksi: Optional[str] = None
    temuan_list: Optional[List[dict]] = None
    
    @field_validator("status_maintenance", mode="before")
    @classmethod
    def format_status(cls, v: Union[str, StatusMaintenanceEnum, None]) -> str:
        if v is None:
            return "Belum diperbaiki"
        val_str = v.value if hasattr(v, "value") else str(v)
        if val_str.lower() in ["pending", "in progress", "proses", "belum diperbaiki", "belum_diperbaiki"]:
            return "Belum diperbaiki"
        if val_str.lower() in ["selesai", "sudah diperbaiki", "sudah_diperbaiki", "sudah"]:
            return "Sudah diperbaiki"
        return "Belum diperbaiki"

    model_config = ConfigDict(from_attributes=True)

class MaintenanceListResponse(BaseModel):
    data: List[MaintenanceResponse]





