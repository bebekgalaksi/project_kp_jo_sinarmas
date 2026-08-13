from pydantic import BaseModel, ConfigDict
from typing import Optional

class TemuanCreate(BaseModel):
    variabel_inspeksi: str
    catatan: Optional[str] = None

class TemuanResponse(BaseModel):
    temuan_id: int
    inspeksi_id: int
    variabel_inspeksi: str
    catatan: Optional[str] = None
    bukti_gambar: Optional[str] = None
    
    model_config = ConfigDict(from_attributes=True)


