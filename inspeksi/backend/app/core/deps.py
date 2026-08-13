from typing import Annotated
from fastapi import Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.session import get_db
from app.services.auth_service import AuthService
from app.services.user_service import UserService
from app.services.lokasi_service import LokasiService
from app.services.inspeksi_service import InspeksiService
from app.services.maintenance_service import MaintenanceService
from app.schemas.user import UserResponse
from app.core.exceptions import UnauthorizedError

security_bearer = HTTPBearer(auto_error=False, description="Masukkan JWT Access Token dengan format: Bearer <token>")

def get_auth_service(db: AsyncSession = Depends(get_db)) -> AuthService:
    return AuthService(db)

def get_user_service(db: AsyncSession = Depends(get_db)) -> UserService:
    return UserService(db)

def get_lokasi_service(db: AsyncSession = Depends(get_db)) -> LokasiService:
    return LokasiService(db)

def get_inspeksi_service(db: AsyncSession = Depends(get_db)) -> InspeksiService:
    return InspeksiService(db)

def get_maintenance_service(db: AsyncSession = Depends(get_db)) -> MaintenanceService:
    return MaintenanceService(db)

async def get_current_user(
    auth_credentials: Annotated[HTTPAuthorizationCredentials, Depends(security_bearer)],
    auth_service: Annotated[AuthService, Depends(get_auth_service)]
) -> UserResponse:
    """
    Dependency untuk memverifikasi JWT Bearer Token di header HTTP
    dan mengembalikan data pengguna saat ini (current_user).
    """
    if not auth_credentials or not auth_credentials.credentials:
        raise UnauthorizedError("Header Authorization dengan Bearer Token diperlukan.")
    
    token = auth_credentials.credentials
    user = await auth_service.get_current_user_from_token(token)
    return user
