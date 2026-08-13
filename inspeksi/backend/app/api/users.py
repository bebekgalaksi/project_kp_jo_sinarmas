from typing import Annotated, List
from fastapi import APIRouter, Depends, status
from app.core.deps import get_user_service
from app.services.user_service import UserService
from app.schemas.user import UserCreate, UserUpdate, UserResponse

router = APIRouter(prefix="/users", tags=["Users"])

@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED, summary="Tambah User Baru")
async def create_user(
    req: UserCreate,
    user_service: Annotated[UserService, Depends(get_user_service)]
) -> UserResponse:
    return await user_service.create_user(req)

@router.get("", response_model=List[UserResponse], status_code=status.HTTP_200_OK, summary="Daftar Seluruh User")
async def get_all_users(
    user_service: Annotated[UserService, Depends(get_user_service)]
) -> List[UserResponse]:
    return await user_service.get_all_users()

@router.get("/{user_id}", response_model=UserResponse, status_code=status.HTTP_200_OK, summary="Detail User")
async def get_user_detail(
    user_id: int,
    user_service: Annotated[UserService, Depends(get_user_service)]
) -> UserResponse:
    return await user_service.get_user_by_id(user_id)

@router.put("/{user_id}", response_model=UserResponse, status_code=status.HTTP_200_OK, summary="Update Data User")
async def update_user(
    user_id: int,
    req: UserUpdate,
    user_service: Annotated[UserService, Depends(get_user_service)]
) -> UserResponse:
    return await user_service.update_user(user_id, req)

@router.delete("/{user_id}", status_code=status.HTTP_200_OK, summary="Hapus User")
async def delete_user(
    user_id: int,
    user_service: Annotated[UserService, Depends(get_user_service)]
) -> dict:
    await user_service.delete_user(user_id)
    return {"status": "success", "message": f"User dengan ID {user_id} berhasil dihapus."}
