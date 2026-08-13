from typing import List
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.user_repo import UserRepository
from app.core.exceptions import ConflictError, NotFoundError
from app.schemas.user import UserCreate, UserUpdate, UserResponse

class UserService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.user_repo = UserRepository(db)

    async def create_user(self, req: UserCreate) -> UserResponse:
        existing_email = await self.user_repo.get_by_email(req.email)
        if existing_email:
            raise ConflictError(f"Email '{req.email}' sudah terdaftar.")
            
        # Simpan password dalam plaintext sesuai instruksi verifikasi langsung
        data = req.model_dump()
        user = await self.user_repo.create(data)
        await self.db.commit()
        await self.db.refresh(user)
        return UserResponse.model_validate(user)

    async def get_all_users(self) -> List[UserResponse]:
        users = await self.user_repo.get_all(limit=1000)
        return [UserResponse.model_validate(u) for u in users]

    async def get_user_by_id(self, user_id: int) -> UserResponse:
        user = await self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError(f"User dengan ID {user_id} tidak ditemukan.")
        return UserResponse.model_validate(user)

    async def update_user(self, user_id: int, req: UserUpdate) -> UserResponse:
        user = await self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError(f"User dengan ID {user_id} tidak ditemukan.")
        # Hanya update field yang dikirim (tidak None)
        update_data = {k: v for k, v in req.model_dump().items() if v is not None}
        # Jika password kosong string, jangan update
        if "password" in update_data and not update_data["password"].strip():
            del update_data["password"]
        user = await self.user_repo.update(user, update_data)
        await self.db.commit()
        await self.db.refresh(user)
        return UserResponse.model_validate(user)

    async def delete_user(self, user_id: int) -> bool:
        user = await self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError(f"User dengan ID {user_id} tidak ditemukan.")
        deleted = await self.user_repo.delete(user_id)
        await self.db.commit()
        return deleted

