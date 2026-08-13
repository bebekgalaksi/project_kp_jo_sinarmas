from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class Pekerja(Base):
    __tablename__ = "pekerja"

    pekerja_id = Column(Integer, primary_key=True, index=True)
    nama_pekerja = Column(String(150), nullable=False)
    umur = Column(Integer, nullable=True)
    asal_id = Column(Integer, ForeignKey("asal.asal_id"), nullable=True)
    karyawan_id = Column(Integer, ForeignKey("karyawan.karyawan_id"), nullable=True)
    vendor_id = Column(Integer, ForeignKey("vendor.vendor_id"), nullable=True)
    nama_pekerjaan = Column(String(150), nullable=True)
    pekerjaan_id = Column(Integer, ForeignKey("pekerjaan.pekerjaan_id"), nullable=True)
    deskripsi_pekerjaan = Column(String(500), nullable=True)
    area_kerja = Column(String(150), nullable=True)
    nama_safety = Column(String(150), nullable=True)
    submitted_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=True)
    status_upload = Column(String(50), nullable=True)  # e.g. "uploaded", "pending"

    # Relationships
    asal = relationship("Asal", lazy="selectin")
    karyawan = relationship("Karyawan", lazy="selectin")
    vendor = relationship("Vendor", lazy="selectin")
    pekerjaan = relationship("Pekerjaan", lazy="selectin")
    kesehatan = relationship("Kesehatan", back_populates="pekerja", lazy="selectin", cascade="all, delete-orphan")
