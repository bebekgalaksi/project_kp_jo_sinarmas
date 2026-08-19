from sqlalchemy import Column, Integer, Float, Boolean, String, ForeignKey, DateTime, func
from sqlalchemy.orm import relationship
from app.database.base import Base

class FtwPekerja(Base):
    __tablename__ = "ftw_pekerja"
    pekerja_id          = Column(Integer, primary_key=True, index=True)
    nama_pekerja        = Column(String(150), nullable=False)
    umur                = Column(Integer, nullable=True)
    asal_id             = Column(Integer, ForeignKey("ftw_asal.asal_id"), nullable=True)
    karyawan_id         = Column(Integer, ForeignKey("ftw_karyawan.karyawan_id"), nullable=True)
    vendor_id           = Column(Integer, ForeignKey("ftw_vendor.vendor_id"), nullable=True)
    nama_pekerjaan      = Column(String(150), nullable=True)
    pekerjaan_id        = Column(Integer, ForeignKey("ftw_pekerjaan.pekerjaan_id"), nullable=True)
    deskripsi_pekerjaan = Column(String(500), nullable=True)
    area_kerja          = Column(String(150), nullable=True)
    nama_safety         = Column(String(150), nullable=True)
    submitted_at        = Column(DateTime(timezone=True), server_default=func.now())
    status_upload       = Column(String(50), nullable=True)

    kesehatans = relationship("FtwKesehatan", back_populates="pekerja")


class FtwKesehatan(Base):
    __tablename__ = "ftw_kesehatan"
    kesehatan_id      = Column(Integer, primary_key=True, index=True)
    pekerja_id        = Column(Integer, ForeignKey("ftw_pekerja.pekerja_id"), nullable=False)
    tekanan_darah     = Column(String(20), nullable=True)
    romberg_test      = Column(String(50), nullable=True)
    suhu              = Column(Float, nullable=True)
    nadi              = Column(Integer, nullable=True)
    spo2              = Column(Integer, nullable=True)
    penyakit_sekarang = Column(String(500), nullable=True)
    riwayat_penyakit  = Column(String(500), nullable=True)
    status_kondisi    = Column(String(50), nullable=True)
    petugas_medis     = Column(String(150), nullable=True)
    status_dilengkapi = Column(Boolean, nullable=False, default=False)
    submitted_at      = Column(DateTime(timezone=True), server_default=func.now())

    pekerja = relationship("FtwPekerja", back_populates="kesehatans")
