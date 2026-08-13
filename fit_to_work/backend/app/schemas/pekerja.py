from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from app.schemas.lookup import AsalResponse, KaryawanResponse, VendorResponse, PekerjaanResponse


class PekerjaBase(BaseModel):
    nama_pekerja: str
    umur: Optional[int] = None
    asal_id: Optional[int] = None
    karyawan_id: Optional[int] = None
    vendor_id: Optional[int] = None
    nama_pekerjaan: Optional[str] = None
    pekerjaan_id: Optional[int] = None
    deskripsi_pekerjaan: Optional[str] = None
    area_kerja: Optional[str] = None
    nama_safety: Optional[str] = None
    status_upload: Optional[str] = None


class PekerjaCreate(PekerjaBase):
    pass


class PekerjaUpdate(BaseModel):
    nama_pekerja: Optional[str] = None
    umur: Optional[int] = None
    asal_id: Optional[int] = None
    karyawan_id: Optional[int] = None
    vendor_id: Optional[int] = None
    nama_pekerjaan: Optional[str] = None
    pekerjaan_id: Optional[int] = None
    deskripsi_pekerjaan: Optional[str] = None
    area_kerja: Optional[str] = None
    nama_safety: Optional[str] = None
    status_upload: Optional[str] = None


class PekerjaResponse(PekerjaBase):
    pekerja_id: int
    submitted_at: Optional[datetime] = None
    asal: Optional[AsalResponse] = None
    karyawan: Optional[KaryawanResponse] = None
    vendor: Optional[VendorResponse] = None
    pekerjaan: Optional[PekerjaanResponse] = None

    model_config = {"from_attributes": True}
