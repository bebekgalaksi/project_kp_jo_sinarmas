from typing import Annotated
from fastapi import APIRouter, Depends, status
from app.core.deps import get_auth_service, get_current_user
from app.services.auth_service import AuthService
from app.schemas.auth import LoginRequest, TokenResponse
from app.schemas.user import UserResponse

router = APIRouter(prefix="/auth", tags=["1. Authentication"])
root_auth_router = APIRouter(tags=["1. Authentication"])

@router.post("/login", response_model=TokenResponse, status_code=status.HTTP_200_OK, summary="Login dengan Nama Lengkap & Password (tanpa enkripsi)")
@root_auth_router.post("/login", response_model=TokenResponse, status_code=status.HTTP_200_OK, summary="Alias /api/login untuk Frontend")
async def login(
    req: LoginRequest,
    auth_service: Annotated[AuthService, Depends(get_auth_service)]
) -> TokenResponse:
    """
    Autentikasi langsung (plaintext password matcher) ke database.
    Mengembalikan JWT Access Token jika kredensial sesuai.
    """
    return await auth_service.login(req)

@router.get("/me", response_model=UserResponse, status_code=status.HTTP_200_OK, summary="Get Current Logged in User")
async def get_my_profile(
    current_user: Annotated[UserResponse, Depends(get_current_user)]
) -> UserResponse:
    """
    Mendapatkan profil pengguna yang sedang login berdasarkan Bearer Token di Header Authorization.
    """
    return current_user
