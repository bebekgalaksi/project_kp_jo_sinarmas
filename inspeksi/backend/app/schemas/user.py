from pydantic import BaseModel, EmailStr, ConfigDict
from typing import Optional

class UserBase(BaseModel):
    nama_lengkap: str
    email: EmailStr
    role: str = "Inspektor"

class UserCreate(UserBase):
    password: str

class UserUpdate(BaseModel):
    nama_lengkap: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    role: Optional[str] = None

class UserResponse(UserBase):
    user_id: int
    
    model_config = ConfigDict(from_attributes=True)
