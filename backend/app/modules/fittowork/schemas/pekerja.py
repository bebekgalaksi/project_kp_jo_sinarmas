from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime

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
    model_config = ConfigDict(from_attributes=True)


class KesehatanBase(BaseModel):
    pekerja_id: int
    tekanan_darah: Optional[str] = None
    romberg_test: Optional[str] = None
    suhu: Optional[float] = None
    nadi: Optional[int] = None
    spo2: Optional[int] = None
    penyakit_sekarang: Optional[str] = None
    riwayat_penyakit: Optional[str] = None
    status_kondisi: Optional[str] = None
    petugas_medis: Optional[str] = None
    status_dilengkapi: bool = False

class KesehatanCreate(KesehatanBase):
    pass

class KesehatanUpdate(BaseModel):
    tekanan_darah: Optional[str] = None
    romberg_test: Optional[str] = None
    suhu: Optional[float] = None
    nadi: Optional[int] = None
    spo2: Optional[int] = None
    penyakit_sekarang: Optional[str] = None
    riwayat_penyakit: Optional[str] = None
    status_kondisi: Optional[str] = None
    petugas_medis: Optional[str] = None
    status_dilengkapi: Optional[bool] = None

class KesehatanResponse(KesehatanBase):
    kesehatan_id: int
    submitted_at: Optional[datetime] = None
    model_config = ConfigDict(from_attributes=True)


class RekapItem(BaseModel):
    pekerja_id: int
    nama_pekerja: str
    area_kerja: Optional[str] = None
    nama_pekerjaan: Optional[str] = None
    submitted_at: Optional[str] = None
    asal_nama: Optional[str] = None
    vendor_nama: Optional[str] = None
    karyawan_tipe: Optional[str] = None
    status_kondisi: Optional[str] = None
    tekanan_darah: Optional[str] = None
    suhu: Optional[float] = None
    nadi: Optional[int] = None
    spo2: Optional[int] = None
    romberg_test: Optional[str] = None
    penyakit_sekarang: Optional[str] = None
    riwayat_penyakit: Optional[str] = None
    petugas_medis: Optional[str] = None
    status_dilengkapi: Optional[bool] = None
    kesehatan_submitted_at: Optional[str] = None

class SummaryResponse(BaseModel):
    total_pekerja: int
    fit: int
    unfit: int
    monitor: int
    belum_diperiksa: int
