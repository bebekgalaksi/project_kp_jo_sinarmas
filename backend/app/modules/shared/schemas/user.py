from pydantic import BaseModel, EmailStr, ConfigDict
from typing import Optional, List
from datetime import datetime

# ── Role Schemas ──
class RoleResponse(BaseModel):
    role_id: int
    role_name: str
    module: str
    description: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

# ── User Schemas ──
class UserBase(BaseModel):
    nama_lengkap: str
    email: Optional[EmailStr] = None

class UserCreate(UserBase):
    password: str
    roles: List[str]  # list role_name, mis: ["ftw_petugas_medis"] atau ["ins_inspektor", "ftw_safety"]

class UserUpdate(BaseModel):
    nama_lengkap: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    is_active: Optional[bool] = None
    roles: Optional[List[str]] = None  # jika diisi, ganti semua role user

class UserResponse(BaseModel):
    user_id: int
    nama_lengkap: str
    email: Optional[str] = None
    is_active: bool
    roles: List[str] = []  # list role_name
    modules: List[str] = []  # modul yang bisa diakses: ["fittowork", "inspeksi"]
    model_config = ConfigDict(from_attributes=True)

class UserResponseSimple(BaseModel):
    """Schema ringkas untuk embed di response lain (mis. inspeksi)."""
    user_id: int
    nama_lengkap: str
    email: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

# ── Auth Schemas ──
class LoginRequest(BaseModel):
    nama_lengkap: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class ChangePasswordRequest(BaseModel):
    new_password: str
