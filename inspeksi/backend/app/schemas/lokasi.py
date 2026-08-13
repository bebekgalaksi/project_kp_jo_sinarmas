from pydantic import BaseModel, ConfigDict, field_validator
from typing import List, Optional, Union

class LokasiCreate(BaseModel):
    nama_lokasi: str
    id_lokasi: Optional[Union[str, int]] = "0"

    @field_validator("id_lokasi", mode="before")
    @classmethod
    def convert_id_lokasi(cls, value):
        return str(value) if value is not None else "0"

class LokasiUpdate(BaseModel):
    nama_lokasi: Optional[str] = None
    id_lokasi: Optional[Union[str, int]] = None

    @field_validator("id_lokasi", mode="before")
    @classmethod
    def convert_id_lokasi(cls, value):
        return str(value) if value is not None else None

class LokasiResponse(BaseModel):
    lokasi_id: int
    nama_lokasi: str
    id_lokasi: Optional[str] = "0"
    
    model_config = ConfigDict(from_attributes=True)

class LokasiListResponse(BaseModel):
    data: List[LokasiResponse]
