from pydantic import BaseModel, ConfigDict
from typing import Optional

class AsalResponse(BaseModel):
    asal_id: int
    nama_asal: str
    model_config = ConfigDict(from_attributes=True)

class KaryawanResponse(BaseModel):
    karyawan_id: int
    tipe_karyawan: str
    model_config = ConfigDict(from_attributes=True)

class VendorResponse(BaseModel):
    vendor_id: int
    nama_vendor: str
    model_config = ConfigDict(from_attributes=True)

class PekerjaanResponse(BaseModel):
    pekerjaan_id: int
    jenis_pekerjaan: str
    model_config = ConfigDict(from_attributes=True)
