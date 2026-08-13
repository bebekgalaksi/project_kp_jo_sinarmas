from pydantic import BaseModel, ConfigDict
from typing import Optional

class LokasiBase(BaseModel):
    nama_lokasi: str
    id_lokasi: Optional[str] = "0"

class LokasiCreate(LokasiBase): pass
class LokasiUpdate(BaseModel):
    nama_lokasi: Optional[str] = None
    id_lokasi: Optional[str] = None

class LokasiResponse(LokasiBase):
    lokasi_id: int
    model_config = ConfigDict(from_attributes=True)
