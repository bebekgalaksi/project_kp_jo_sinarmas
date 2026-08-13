from pydantic import BaseModel
from app.schemas.user import UserResponse

class LoginRequest(BaseModel):
    nama_lengkap: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
