from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class KesehatanBase(BaseModel):
    pekerja_id: int
    tekanan_darah: Optional[str] = None
    romberg_test: Optional[str] = None
    suhu: Optional[float] = None
    nadi: Optional[int] = None
    spo2: Optional[int] = None
    penyakit_sekarang: Optional[str] = None
    riwayat_penyakit: Optional[str] = None
    status_kondisi: Optional[str] = None   # "Fit" | "Unfit" | "Monitor"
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
    model_config = {"from_attributes": True}
