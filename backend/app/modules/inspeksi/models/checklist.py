from sqlalchemy import Column, Integer, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from app.database.base import Base

class InsDetailEmergencyLamp(Base):
    __tablename__ = "ins_detail_emergency_lamp"
    el_id                      = Column(Integer, primary_key=True)
    inspeksi_id                = Column(Integer, ForeignKey("ins_inspeksi.inspeksi_id", ondelete="CASCADE"), nullable=False, unique=True)
    bersih_dari_kotoran        = Column(Boolean, default=False, nullable=False)
    kondisi_lampu_baik         = Column(Boolean, default=False, nullable=False)
    tidak_ada_penghalang       = Column(Boolean, default=False, nullable=False)
    terpasang_stabil           = Column(Boolean, default=False, nullable=False)
    indikator_charge_menyala   = Column(Boolean, default=False, nullable=False)
    otomatis_menyala_saat_test = Column(Boolean, default=False, nullable=False)
    kedua_led_menyala          = Column(Boolean, default=False, nullable=False)
    arah_fokus_evakuasi        = Column(Boolean, default=False, nullable=False)
    inspeksi = relationship("InsInspeksi", back_populates="detail_emergency_lamp")

class InsDetailSafetyShower(Base):
    __tablename__ = "ins_detail_safety_shower"
    ss_id                     = Column(Integer, primary_key=True)
    inspeksi_id               = Column(Integer, ForeignKey("ins_inspeksi.inspeksi_id", ondelete="CASCADE"), nullable=False, unique=True)
    mudah_diakses             = Column(Boolean, default=False, nullable=False)
    main_valve_open           = Column(Boolean, default=False, nullable=False)
    handle_shower_baik        = Column(Boolean, default=False, nullable=False)
    shower_menyala_otomatis   = Column(Boolean, default=False, nullable=False)
    air_shower_jernih         = Column(Boolean, default=False, nullable=False)
    handle_eyewash_baik       = Column(Boolean, default=False, nullable=False)
    eyewash_tertutup          = Column(Boolean, default=False, nullable=False)
    penutup_eyewash_otomatis  = Column(Boolean, default=False, nullable=False)
    eyewash_menyala_otomatis  = Column(Boolean, default=False, nullable=False)
    air_eyewash_jernih        = Column(Boolean, default=False, nullable=False)
    saluran_pembuangan_lancar = Column(Boolean, default=False, nullable=False)
    inspeksi = relationship("InsInspeksi", back_populates="detail_safety_shower")

class InsDetailSpillKit(Base):
    __tablename__ = "ins_detail_spill_kit"
    sk_id                        = Column(Integer, primary_key=True)
    inspeksi_id                  = Column(Integer, ForeignKey("ins_inspeksi.inspeksi_id", ondelete="CASCADE"), nullable=False, unique=True)
    box_kondisi_baik             = Column(Boolean, default=False, nullable=False)
    hazmat_tersedia_baik         = Column(Boolean, default=False, nullable=False)
    kacamata_tersedia_baik       = Column(Boolean, default=False, nullable=False)
    sarung_tangan_tersedia_baik  = Column(Boolean, default=False, nullable=False)
    masker_tersedia_baik         = Column(Boolean, default=False, nullable=False)
    kantong_limbah_tersedia_baik = Column(Boolean, default=False, nullable=False)
    absorbent_pad_tersedia_baik  = Column(Boolean, default=False, nullable=False)
    inspeksi = relationship("InsInspeksi", back_populates="detail_spill_kit")
