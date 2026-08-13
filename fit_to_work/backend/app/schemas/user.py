from pydantic import BaseModel, EmailStr
from typing import Optional


class UserBase(BaseModel):
    nama_lengkap: str
    email: EmailStr
    role: str  # "petugas_medis" | "ehfs" | "safety"


class UserCreate(UserBase):
    password: str


class UserUpdate(BaseModel):
    nama_lengkap: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = None   # kosong = tidak diubah
    role: Optional[str] = None


class UserResponse(UserBase):
    user_id: int
    model_config = {"from_attributes": True}


# ── Auth Schemas ──────────────────────────────────────────────
class LoginRequest(BaseModel):
    nama_lengkap: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
