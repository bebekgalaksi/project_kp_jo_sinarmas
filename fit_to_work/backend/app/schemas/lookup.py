from pydantic import BaseModel


class AsalBase(BaseModel):
    nama_asal: str

class AsalCreate(AsalBase):
    pass

class AsalResponse(AsalBase):
    asal_id: int
    model_config = {"from_attributes": True}


class KaryawanBase(BaseModel):
    tipe_karyawan: str

class KaryawanCreate(KaryawanBase):
    pass

class KaryawanResponse(KaryawanBase):
    karyawan_id: int
    model_config = {"from_attributes": True}


class VendorBase(BaseModel):
    nama_vendor: str

class VendorCreate(VendorBase):
    pass

class VendorResponse(VendorBase):
    vendor_id: int
    model_config = {"from_attributes": True}


class PekerjaanBase(BaseModel):
    jenis_pekerjaan: str

class PekerjaanCreate(PekerjaanBase):
    pass

class PekerjaanResponse(PekerjaanBase):
    pekerjaan_id: int
    model_config = {"from_attributes": True}
