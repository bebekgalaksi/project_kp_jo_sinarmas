from pydantic import BaseModel, ConfigDict

class EmergencyLampChecklist(BaseModel):
    bersih_dari_kotoran: bool = False
    kondisi_lampu_baik: bool = False
    tidak_ada_penghalang: bool = False
    terpasang_stabil: bool = False
    indikator_charge_menyala: bool = False
    otomatis_menyala_saat_test: bool = False
    kedua_led_menyala: bool = False
    arah_fokus_evakuasi: bool = False

class EmergencyLampResponse(EmergencyLampChecklist):
    el_id: int
    inspeksi_id: int
    model_config = ConfigDict(from_attributes=True)


class SafetyShowerChecklist(BaseModel):
    mudah_diakses: bool = False
    main_valve_open: bool = False
    handle_shower_baik: bool = False
    shower_menyala_otomatis: bool = False
    air_shower_jernih: bool = False
    handle_eyewash_baik: bool = False
    eyewash_tertutup: bool = False
    penutup_eyewash_otomatis: bool = False
    eyewash_menyala_otomatis: bool = False
    air_eyewash_jernih: bool = False
    saluran_pembuangan_lancar: bool = False

class SafetyShowerResponse(SafetyShowerChecklist):
    ss_id: int
    inspeksi_id: int
    model_config = ConfigDict(from_attributes=True)


class SpillKitChecklist(BaseModel):
    box_kondisi_baik: bool = False
    hazmat_tersedia_baik: bool = False
    kacamata_tersedia_baik: bool = False
    sarung_tangan_tersedia_baik: bool = False
    masker_tersedia_baik: bool = False
    kantong_limbah_tersedia_baik: bool = False
    absorbent_pad_tersedia_baik: bool = False

class SpillKitResponse(SpillKitChecklist):
    sk_id: int
    inspeksi_id: int
    model_config = ConfigDict(from_attributes=True)


