from pydantic import BaseModel, EmailStr, ConfigDict, model_validator
from typing import Optional, List, Any

ROLE_ALIAS_MAP = {
    "master": "superadmin",
    "superadmin": "superadmin",
    "Supervisor": "ins_supervisor",
    "ins_supervisor": "ins_supervisor",
    "Inspektor": "ins_inspektor",
    "ins_inspektor": "ins_inspektor",
    "User": "ins_user",
    "ins_user": "ins_user",
    "petugas_medis": "ftw_petugas_medis",
    "ftw_petugas_medis": "ftw_petugas_medis",
    "ehfs": "ftw_ehfs",
    "ftw_ehfs": "ftw_ehfs",
    "safety": "ftw_safety",
    "ftw_safety": "ftw_safety",
}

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
    roles: Optional[List[str]] = None

    @model_validator(mode='before')
    @classmethod
    def normalize_roles(cls, values: Any) -> Any:
        if isinstance(values, dict):
            roles = values.get('roles')
            role = values.get('role')
            if not roles and role:
                mapped = ROLE_ALIAS_MAP.get(role, role)
                values['roles'] = [mapped]
            elif roles and isinstance(roles, list):
                values['roles'] = [ROLE_ALIAS_MAP.get(r, r) for r in roles]
        return values

class UserUpdate(BaseModel):
    nama_lengkap: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    is_active: Optional[bool] = None
    roles: Optional[List[str]] = None

    @model_validator(mode='before')
    @classmethod
    def normalize_roles(cls, values: Any) -> Any:
        if isinstance(values, dict):
            roles = values.get('roles')
            role = values.get('role')
            if not roles and role:
                mapped = ROLE_ALIAS_MAP.get(role, role)
                values['roles'] = [mapped]
            elif roles and isinstance(roles, list):
                values['roles'] = [ROLE_ALIAS_MAP.get(r, r) for r in roles]
        return values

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

class ProfileUpdateRequest(BaseModel):
    nama_lengkap: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None

class PaginatedUserResponse(BaseModel):
    data: List[UserResponse]
    total: int
    page: int
    size: int
