from typing import Annotated, List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.database.session import get_db
from app.core.deps import get_current_user, require_superadmin
from app.modules.shared.models.user import User
from app.modules.shared.schemas.user import UserCreate, UserUpdate, UserResponse, PaginatedUserResponse
from app.modules.shared.services.auth_user_service import UserService
from typing import Optional

router = APIRouter(prefix="/admin/users", tags=["2. Admin - Kelola Pengguna"])

def get_user_service(db: AsyncSession = Depends(get_db)) -> UserService:
    return UserService(db)

@router.get("", response_model=PaginatedUserResponse, summary="Daftar semua pengguna")
async def list_users(
    _: Annotated[User, Depends(require_superadmin)],
    svc: Annotated[UserService, Depends(get_user_service)],
    page: int = 1,
    size: int = 20,
    search: Optional[str] = None
) -> PaginatedUserResponse:
    skip = (page - 1) * size
    return await svc.get_all_users(skip=skip, limit=size, search=search)

@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED,
             summary="Tambah pengguna baru")
async def create_user(
    req: UserCreate,
    current: Annotated[User, Depends(require_superadmin)],
    svc: Annotated[UserService, Depends(get_user_service)]
) -> UserResponse:
    """Superadmin menambah user baru. Validasi duplikat nama_lengkap dilakukan otomatis."""
    return await svc.create_user(req)

@router.get("/{user_id}", response_model=UserResponse, summary="Detail pengguna")
async def get_user(
    user_id: int,
    _: Annotated[User, Depends(require_superadmin)],
    svc: Annotated[UserService, Depends(get_user_service)]
) -> UserResponse:
    return await svc.get_user_by_id(user_id)

@router.put("/{user_id}", response_model=UserResponse, summary="Update data pengguna")
async def update_user(
    user_id: int,
    req: UserUpdate,
    current: Annotated[User, Depends(require_superadmin)],
    svc: Annotated[UserService, Depends(get_user_service)]
) -> UserResponse:
    return await svc.update_user(user_id, req, current)

@router.delete("/{user_id}", status_code=status.HTTP_200_OK, summary="Hapus pengguna")
async def delete_user(
    user_id: int,
    current: Annotated[User, Depends(require_superadmin)],
    svc: Annotated[UserService, Depends(get_user_service)]
) -> dict:
    await svc.delete_user(user_id, current)
    return {"success": True, "message": f"User ID {user_id} berhasil dihapus."}
