from typing import Annotated, List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.database.session import get_db
from app.core.deps import get_current_user, require_superadmin
from app.modules.shared.models.user import User
from app.modules.shared.schemas.user import LoginRequest, TokenResponse, UserResponse, ChangePasswordRequest, ProfileUpdateRequest
from app.modules.shared.services.auth_user_service import AuthService

router = APIRouter(prefix="/auth", tags=["1. Autentikasi"])

def get_auth_service(db: AsyncSession = Depends(get_db)) -> AuthService:
    return AuthService(db)

@router.post(
    "/login",
    response_model=TokenResponse,
    status_code=status.HTTP_200_OK,
    summary="Login dengan Nama Lengkap & Password"
)
async def login(
    req: LoginRequest,
    auth_service: Annotated[AuthService, Depends(get_auth_service)]
) -> TokenResponse:
    """
    Autentikasi pengguna. Mengembalikan JWT Access Token dan info user (termasuk roles & modules).
    Gunakan field `modules` untuk menentukan redirect setelah login:
    - ["fittowork", "inspeksi"] atau [] (superadmin) -> /select-module
    - ["fittowork"] -> /fittowork/home
    - ["inspeksi"] -> /inspeksi/menu
    """
    return await auth_service.login(req)

@router.get(
    "/me",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Info user yang sedang login"
)
async def get_me(
    current_user: Annotated[User, Depends(get_current_user)],
    auth_service: Annotated[AuthService, Depends(get_auth_service)]
) -> UserResponse:
    return await auth_service.get_me(current_user)

@router.post(
    "/change-password",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Ganti password (termasuk first-login reset)"
)
async def change_password(
    req: ChangePasswordRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: AsyncSession = Depends(get_db)
) -> UserResponse:
    """Endpoint untuk ganti password. Wajib dipanggil jika password == RESET_REQUIRED."""
    from app.modules.shared.services.auth_user_service import UserService
    svc = UserService(db)
    return await svc.change_password(current_user.user_id, req.new_password)

@router.put(
    "/profile",
    response_model=UserResponse,
    status_code=status.HTTP_200_OK,
    summary="Update profil sendiri (Nama, Email, Password)"
)
async def update_profile(
    req: ProfileUpdateRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    auth_service: Annotated[AuthService, Depends(get_auth_service)],
    db: AsyncSession = Depends(get_db)
) -> UserResponse:
    """Endpoint untuk mengubah nama lengkap, email, dan password sendiri."""
    return await auth_service.update_profile(current_user, req, db)
