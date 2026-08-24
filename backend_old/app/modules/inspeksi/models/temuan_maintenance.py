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

    @property
    def nama_lokasi(self):
        if self.inspeksi and self.inspeksi.lokasi:
            return self.inspeksi.lokasi.nama_lokasi
        return None

    @property
    def lokasi_id(self):
        if self.inspeksi and self.inspeksi.lokasi:
            return self.inspeksi.lokasi.lokasi_id
        return None

    @property
    def tanggal_inspeksi(self):
        if self.inspeksi:
            return self.inspeksi.tanggal
        return None

    @property
    def jenis_inspeksi(self):
        if self.inspeksi:
            return getattr(self.inspeksi.jenis_inspeksi, "value", self.inspeksi.jenis_inspeksi)
        return None

    @property
    def nama_teknisi(self):
        if self.user:
            return self.user.nama_lengkap
        return None

    @property
    def temuan_list(self):
        if self.inspeksi and getattr(self.inspeksi, "temuans", None):
            return [
                {
                    "temuan_id": t.temuan_id,
                    "variabel_inspeksi": t.variabel_inspeksi,
                    "catatan": t.catatan,
                    "bukti_gambar": f"/static/inspeksi_temuan/{t.bukti_gambar}" if t.bukti_gambar and not t.bukti_gambar.startswith("/static/") else t.bukti_gambar
                }
                for t in self.inspeksi.temuans
            ]
        return []

