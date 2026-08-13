import enum
from sqlalchemy import Column, Integer, String, Date, Text, ForeignKey, Enum as SQLEnum
from sqlalchemy.orm import relationship
from app.database.base import Base

class StatusMaintenanceEnum(str, enum.Enum):
    BELUM_DIPERBAIKI = "Belum diperbaiki"
    SUDAH_DIPERBAIKI = "Sudah diperbaiki"

class Maintenance(Base):
    __tablename__ = "maintenance"

    maintenance_id = Column(Integer, primary_key=True, index=True)
    inspeksi_id = Column(Integer, ForeignKey("inspeksi.inspeksi_id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id", ondelete="RESTRICT"), nullable=False, index=True)
    tanggal_perbaikan = Column(Date, nullable=True)
    waktu_perbaikan = Column(String(20), nullable=True)
    tindakan_perbaikan = Column(Text, nullable=True)
    hasil_gambar = Column(String(255), nullable=True)
    nama_petugas = Column(String(150), nullable=True)
    status_maintenance = Column(String(50), default=StatusMaintenanceEnum.BELUM_DIPERBAIKI.value, nullable=False, index=True)

    # Relationships
    inspeksi = relationship("Inspeksi", back_populates="maintenances", lazy="selectin")
    user = relationship("User", back_populates="maintenances", lazy="selectin")

    @property
    def nama_teknisi(self) -> str:
        if self.nama_petugas and self.nama_petugas.strip():
            return self.nama_petugas.strip()
        return self.user.nama_lengkap if self.user else f"User #{self.user_id}"

    @property
    def nama_petugas_maintenance(self) -> str:
        return self.nama_teknisi

    @property
    def tanggal_maintenance(self):
        return self.tanggal_perbaikan

    @property
    def waktu_maintenance(self) -> str:
        return self.waktu_perbaikan or ""

    @property
    def tindakan_maintenance(self) -> str:
        return self.tindakan_perbaikan or ""

    @property
    def hasil_maintenance_gambar(self):
        if self.hasil_gambar:
            if self.hasil_gambar.startswith("/static/"):
                return self.hasil_gambar
            return f"/static/inspeksi_temuan/{self.hasil_gambar}"
        return None

    @property
    def tanggal_inspeksi(self):
        return self.inspeksi.tanggal if self.inspeksi else None

    @property
    def nama_lokasi(self) -> str:
        return self.inspeksi.lokasi.nama_lokasi if (self.inspeksi and self.inspeksi.lokasi) else ""

    @property
    def jenis_inspeksi(self) -> str:
        if self.inspeksi and self.inspeksi.jenis_inspeksi:
            val = self.inspeksi.jenis_inspeksi
            return val.value if hasattr(val, "value") else str(val)
        return "Inspeksi"

    @property
    def temuan_list(self) -> list:
        if not self.inspeksi:
            return []
        bad_items = []
        if getattr(self.inspeksi, "hasil", None):
            for h in self.inspeksi.hasil:
                if str(h.get("status", "")).lower() == "no":
                    bad_items.append({
                        "variabel_inspeksi": h.get("item", ""),
                        "catatan": h.get("catatan", ""),
                        "bukti_gambar": h.get("bukti_gambar")
                    })
        if not bad_items and getattr(self.inspeksi, "temuans", None):
            for t in self.inspeksi.temuans:
                bg = t.bukti_gambar
                bg_url = None
                if bg:
                    if not bg.startswith("/") and not bg.startswith("http"):
                        bg_url = f"/static/inspeksi_temuan/{bg}"
                    else:
                        bg_url = bg
                bad_items.append({
                    "variabel_inspeksi": t.variabel_inspeksi or "Temuan Inspeksi",
                    "catatan": t.catatan or "",
                    "bukti_gambar": bg_url
                })
        return bad_items

