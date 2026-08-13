import enum
from sqlalchemy import Column, Integer, String, Date, Time, ForeignKey, Enum as SQLEnum
from sqlalchemy.orm import relationship
from app.database.base import Base

class JenisInspeksiEnum(str, enum.Enum):
    EMERGENCY_LAMP = "Emergency Lamp"
    SAFETY_SHOWER = "Safety Shower"
    SPILL_KIT = "Spill Kit"

class StatusInspeksiEnum(str, enum.Enum):
    BAIK = "Baik"
    TIDAK_BAIK = "Tidak Baik"

class Inspeksi(Base):
    __tablename__ = "inspeksi"

    inspeksi_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False, index=True)
    lokasi_id = Column(Integer, ForeignKey("lokasi.lokasi_id", ondelete="RESTRICT"), nullable=False, index=True)
    tanggal = Column(Date, nullable=False)
    jam = Column(Time, nullable=False)
    jenis_inspeksi = Column(SQLEnum(JenisInspeksiEnum, name="jenis_inspeksi_enum", create_type=False, values_callable=lambda x: [e.value for e in x]), nullable=False, index=True)
    status_inspeksi = Column(SQLEnum(StatusInspeksiEnum, name="status_inspeksi_enum", create_type=False, values_callable=lambda x: [e.value for e in x]), default=StatusInspeksiEnum.BAIK, nullable=False, index=True)

    # Relationships dengan selectin loading agar optimal pada query detail (menghindari N+1)
    user = relationship("User", back_populates="inspeksis", lazy="selectin")
    lokasi = relationship("Lokasi", back_populates="inspeksis", lazy="selectin")
    
    detail_emergency_lamp = relationship("DetailEmergencyLamp", back_populates="inspeksi", uselist=False, cascade="all, delete-orphan", lazy="selectin")
    detail_safety_shower = relationship("DetailSafetyShower", back_populates="inspeksi", uselist=False, cascade="all, delete-orphan", lazy="selectin")
    detail_spill_kit = relationship("DetailSpillKit", back_populates="inspeksi", uselist=False, cascade="all, delete-orphan", lazy="selectin")
    
    temuans = relationship("InspeksiTemuan", back_populates="inspeksi", cascade="all, delete-orphan", lazy="selectin")
    maintenances = relationship("Maintenance", back_populates="inspeksi", cascade="all, delete-orphan", lazy="selectin")

    @property
    def nama_lokasi(self) -> str:
        return self.lokasi.nama_lokasi if self.lokasi else f"Lokasi #{self.lokasi_id}"

    @property
    def nama_inspektor(self) -> str:
        return self.user.nama_lengkap if self.user else f"User #{self.user_id}"

    @property
    def jenis(self) -> str:
        if self.jenis_inspeksi == "Emergency Lamp":
            return "emergency-lamp"
        elif self.jenis_inspeksi == "Safety Shower":
            return "safety-shower"
        elif self.jenis_inspeksi == "Spill Kit":
            return "spill-kit"
        return str(self.jenis_inspeksi).lower().replace(" ", "-")

    @property
    def hasil(self) -> list:
        items_map = []
        detail = None
        if self.jenis_inspeksi == "Emergency Lamp" or self.jenis == "emergency-lamp":
            items_map = EL_ITEMS
            detail = self.detail_emergency_lamp
        elif self.jenis_inspeksi == "Safety Shower" or self.jenis == "safety-shower":
            items_map = SS_ITEMS
            detail = self.detail_safety_shower
        elif self.jenis_inspeksi == "Spill Kit" or self.jenis == "spill-kit":
            items_map = SK_ITEMS
            detail = self.detail_spill_kit

        # Cek apakah detail terisi dengan nilai boolean rekam sebenarnya
        has_any_true = False
        if detail:
            for _, col in items_map:
                if getattr(detail, col, False) is True:
                    has_any_true = True
                    break

        matched_temuans = set()
        result = []
        for label, col in items_map:
            label_key = label.strip().lower()
            temuan = None
            if self.temuans:
                for t in self.temuans:
                    t_key = (t.variabel_inspeksi or "").strip().lower()
                    if t_key == label_key or t_key in label_key or label_key in t_key:
                        if t not in matched_temuans:
                            temuan = t
                            matched_temuans.add(t)
                            break
            
            status = "yes"
            catatan = ""
            bukti_gambar = None
            bukti_nama = None

            if temuan:
                status = "no"
                catatan = temuan.catatan or ""
                bg = temuan.bukti_gambar
                if bg:
                    if not bg.startswith("/") and not bg.startswith("http"):
                        bukti_gambar = f"/static/inspeksi_temuan/{bg}"
                    else:
                        bukti_gambar = bg
                    bukti_nama = bg.split("/")[-1]
            elif detail and has_any_true:
                val = getattr(detail, col, None)
                if val is False:
                    status = "no"

            result.append({
                "item": label.strip(),
                "status": status,
                "catatan": catatan,
                "bukti_gambar": bukti_gambar,
                "bukti_nama": bukti_nama
            })

        if self.temuans:
            for t in self.temuans:
                if t not in matched_temuans:
                    bg = t.bukti_gambar
                    bg_url = None
                    bg_nama = None
                    if bg:
                        if not bg.startswith("/") and not bg.startswith("http"):
                            bg_url = f"/static/inspeksi_temuan/{bg}"
                        else:
                            bg_url = bg
                        bg_nama = bg.split("/")[-1]
                    result.append({
                        "item": t.variabel_inspeksi or "Temuan Lainnya",
                        "status": "no",
                        "catatan": t.catatan or "",
                        "bukti_gambar": bg_url,
                        "bukti_nama": bg_nama
                    })

        return result


EL_ITEMS = [
    ("Lampu bersih dari debu, kotoran, atau sarang serangga", "bersih_dari_kotoran"),
    ("Lampu dalam keadaan baik (tidak pecah, buram, atau berubah warna)", "kondisi_lampu_baik"),
    ("Tidak ada penghalang di depan lampu", "tidak_ada_penghalang"),
    ("Lampu terpasang stabil dan tidak mudah terjatuh", "terpasang_stabil"),
    ("Indikator menyala merah jika keadaan charge", "indikator_charge_menyala"),
    ("Lampu otomatis menyala pada saat tombol test di tekan", "otomatis_menyala_saat_test"),
    ("Kedua lampu LED dalam satu unit dapat menyala ", "kedua_led_menyala"),
    ("Arah pencahayaan fokus ke jalur evakuasi", "arah_fokus_evakuasi")
]

SS_ITEMS = [
    ("Safety shower mudah diakses serta bebas dari halangan atau hambatan apapun", "mudah_diakses"),
    ("Main valve (sumber air) dalam kondisi normally open", "main_valve_open"),
    ("Handle pada safety shower dalam kondisi baik dan siap dioperasikan", "handle_shower_baik"),
    ("Safety shower dapat langsung menyala dan tetap menyala tanpa harus dipegang (minimal selama 15 menit)", "shower_menyala_otomatis"),
    ("Safety shower dapat mengalirkan air yang jernih (tidak berwarna dan tidak berbau)", "air_shower_jernih"),
    ("Handle valve pada eye wash dalam kondisi baik dan siap dioperasikan", "handle_eyewash_baik"),
    ("Eye wash dalam kondisi tertutup saat tidak dioperasikan (memiliki penutup)", "eyewash_tertutup"),
    ("Penutup eye wash dapat terbuka secara otomatis saat eye wash dioperasikan", "penutup_eyewash_otomatis"),
    ("Eye wash dapat langsung menyala dan tetap menyala tanpa harus dipegang (minimal selama 15 menit)", "eyewash_menyala_otomatis"),
    ("Eye wash dapat mengalirkan air yang jernih (tidak berwarna dan tidak berbau)", "air_eyewash_jernih"),
    ("Saluran pembuangan air dalam kondisi baik dan tidak tersumbat", "saluran_pembuangan_lancar")
]

SK_ITEMS = [
    ("Box spill kit dalam kondisi baik", "box_kondisi_baik"),
    ("Tersedia hazmat dengan kondisi baik dan siap digunakan", "hazmat_tersedia_baik"),
    ("Tersedia kacamata pelindung dengan kondisi baik dan siap digunakan", "kacamata_tersedia_baik"),
    ("Tersedia sarung tangan pelindung dengan kondisi baik dan siap digunakan", "sarung_tangan_tersedia_baik"),
    ("Tersedia masker dengan kondisi baik dan siap digunakan", "masker_tersedia_baik"),
    ("Tersedia kantong limbah dengan kondisi baik dan siap digunakan", "kantong_limbah_tersedia_baik"),
    ("Tersedia absorbent pad dengan kondisi baik dan siap digunakan", "absorbent_pad_tersedia_baik")
]
