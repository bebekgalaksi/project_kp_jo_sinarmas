import enum
class StatusMaintenanceEnum(str, enum.Enum):
    BELUM_DIPERBAIKI = "Belum diperbaiki"
    SUDAH_DIPERBAIKI = "Sudah diperbaiki"
from sqlalchemy import Column, Integer, String, Text, ForeignKey, Date
from sqlalchemy.orm import relationship
from app.database.base import Base

class InsInspeksiTemuan(Base):
    __tablename__ = "ins_inspeksi_temuan"
    temuan_id         = Column(Integer, primary_key=True)
    inspeksi_id       = Column(Integer, ForeignKey("ins_inspeksi.inspeksi_id", ondelete="CASCADE"), nullable=False)
    variabel_inspeksi = Column(String(255), nullable=False)
    catatan           = Column(Text, nullable=True)
    bukti_gambar      = Column(String(255), nullable=True)
    inspeksi = relationship("InsInspeksi", back_populates="temuans")

class InsMaintenance(Base):
    __tablename__ = "ins_maintenance"
    maintenance_id     = Column(Integer, primary_key=True)
    inspeksi_id        = Column(Integer, ForeignKey("ins_inspeksi.inspeksi_id", ondelete="CASCADE"), nullable=False)
    user_id            = Column(Integer, ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=False)
    tanggal_perbaikan  = Column(Date, nullable=True)
    waktu_perbaikan    = Column(String(20), nullable=True)
    tindakan_perbaikan = Column(Text, nullable=True)
    hasil_gambar       = Column(String(255), nullable=True)
    nama_petugas       = Column(String(150), nullable=True)
    status_maintenance = Column(String(50), nullable=False, default="Belum diperbaiki")
    inspeksi = relationship("InsInspeksi", back_populates="maintenances")
    user     = relationship("User", back_populates="maintenances")

