from sqlalchemy import Column, Integer, String, Float, Boolean, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from app.database import Base


class Kesehatan(Base):
    __tablename__ = "kesehatan"

    kesehatan_id = Column(Integer, primary_key=True, index=True)
    pekerja_id = Column(Integer, ForeignKey("pekerja.pekerja_id"), nullable=False)
    tekanan_darah = Column(String(20), nullable=True)    # e.g. "120/80"
    romberg_test = Column(String(50), nullable=True)     # e.g. "Normal", "Abnormal"
    suhu = Column(Float, nullable=True)                  # e.g. 36.5
    nadi = Column(Integer, nullable=True)                # bpm
    spo2 = Column(Integer, nullable=True)                # %
    penyakit_sekarang = Column(String(500), nullable=True)
    riwayat_penyakit = Column(String(500), nullable=True)
    status_kondisi = Column(String(50), nullable=True)   # "Fit" | "Unfit" | "Monitor"
    petugas_medis = Column(String(150), nullable=True)   # nama petugas yang input
    status_dilengkapi = Column(Boolean, default=False, nullable=False)
    submitted_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    # Relationship
    pekerja = relationship("Pekerja", back_populates="kesehatan")
