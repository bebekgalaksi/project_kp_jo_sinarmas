import enum
from sqlalchemy import Column, Integer, String, Date, Time, Enum, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from app.database.base import Base

class JenisInspeksiEnum(str, enum.Enum):
    EMERGENCY_LAMP = "Emergency Lamp"
    SAFETY_SHOWER  = "Safety Shower"
    SPILL_KIT      = "Spill Kit"

class StatusInspeksiEnum(str, enum.Enum):
    BAIK       = "Baik"
    TIDAK_BAIK = "Tidak Baik"

class InsLokasi(Base):
    __tablename__ = "ins_lokasi"
    lokasi_id   = Column(Integer, primary_key=True, index=True)
    nama_lokasi = Column(String(150), nullable=False)
    id_lokasi   = Column(String(50), default="0", index=True, unique=True)
    inspeksis   = relationship("InsInspeksi", back_populates="lokasi")

class InsInspeksi(Base):
    __tablename__ = "ins_inspeksi"
    inspeksi_id     = Column(Integer, primary_key=True, index=True)
    user_id         = Column(Integer, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True)
    lokasi_id       = Column(Integer, ForeignKey("ins_lokasi.lokasi_id", ondelete="RESTRICT"), nullable=False, index=True)
    tanggal         = Column(Date, nullable=False)
    jam             = Column(Time, nullable=False)
    jenis_inspeksi  = Column(Enum(JenisInspeksiEnum, name="jenis_inspeksi_enum", values_callable=lambda obj: [e.value for e in obj]), nullable=False)
    status_inspeksi = Column(Enum(StatusInspeksiEnum, name="status_inspeksi_enum", values_callable=lambda obj: [e.value for e in obj]), nullable=False, default=StatusInspeksiEnum.BAIK)

    user              = relationship("User", back_populates="inspeksis")
    lokasi            = relationship("InsLokasi", back_populates="inspeksis")
    detail_emergency_lamp = relationship("InsDetailEmergencyLamp", back_populates="inspeksi", uselist=False, cascade="all, delete-orphan")
    detail_safety_shower  = relationship("InsDetailSafetyShower",  back_populates="inspeksi", uselist=False, cascade="all, delete-orphan")
    detail_spill_kit      = relationship("InsDetailSpillKit",      back_populates="inspeksi", uselist=False, cascade="all, delete-orphan")
    temuans           = relationship("InsInspeksiTemuan", back_populates="inspeksi", cascade="all, delete-orphan")
    maintenances      = relationship("InsMaintenance", back_populates="inspeksi", cascade="all, delete-orphan")

    @property
    def nama_lokasi(self):
        return self.lokasi.nama_lokasi if self.lokasi else None

    @property
    def nama_inspektor(self):
        return self.user.nama_lengkap if self.user else None

EL_ITEMS = [
    ("Bersih dari kotoran", "bersih_dari_kotoran"),
    ("Kondisi lampu baik", "kondisi_lampu_baik"),
    ("Tidak ada penghalang", "tidak_ada_penghalang"),
    ("Terpasang stabil", "terpasang_stabil"),
    ("Lampu indikator charge menyala", "indikator_charge_menyala"),
    ("Otomatis menyala saat test", "otomatis_menyala_saat_test"),
    ("Kedua LED menyala", "kedua_led_menyala"),
    ("Arah fokus evakuasi", "arah_fokus_evakuasi"),
]

SS_ITEMS = [
    ("Mudah diakses", "mudah_diakses"),
    ("Main valve open", "main_valve_open"),
    ("Handle shower baik", "handle_shower_baik"),
    ("Shower menyala otomatis", "shower_menyala_otomatis"),
    ("Air shower jernih", "air_shower_jernih"),
    ("Handle eyewash baik", "handle_eyewash_baik"),
    ("Eyewash tertutup", "eyewash_tertutup"),
    ("Penutup eyewash otomatis", "penutup_eyewash_otomatis"),
    ("Eyewash menyala otomatis", "eyewash_menyala_otomatis"),
    ("Air eyewash jernih", "air_eyewash_jernih"),
    ("Saluran pembuangan lancar", "saluran_pembuangan_lancar"),
]

SK_ITEMS = [
    ("Box kondisi baik", "box_kondisi_baik"),
    ("Hazmat tersedia baik", "hazmat_tersedia_baik"),
    ("Kacamata tersedia baik", "kacamata_tersedia_baik"),
    ("Sarung tangan tersedia baik", "sarung_tangan_tersedia_baik"),
    ("Masker tersedia baik", "masker_tersedia_baik"),
    ("Kantong limbah tersedia baik", "kantong_limbah_tersedia_baik"),
    ("Absorbent pad tersedia baik", "absorbent_pad_tersedia_baik"),
]
