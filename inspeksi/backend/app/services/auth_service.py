from typing import Optional, Dict, Any
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.user_repo import UserRepository
from app.core.security import create_access_token, verify_password_plaintext, verify_access_token
from app.core.exceptions import UnauthorizedError
from app.schemas.auth import LoginRequest, TokenResponse
from app.schemas.user import UserResponse

class AuthService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.user_repo = UserRepository(db)

    async def login(self, req: LoginRequest) -> TokenResponse:
        user = await self.user_repo.get_by_nama_lengkap(req.nama_lengkap)
        if not user:
            # Opsional: cari berdasarkan email jika pengguna memasukkan email
            user = await self.user_repo.get_by_email(req.nama_lengkap)
            
        if not user or not verify_password_plaintext(req.password, user.password):
            raise UnauthorizedError("Nama pengguna atau kata sandi tidak cocok.")

        token = create_access_token(subject=user.user_id)
        return TokenResponse(
            access_token=token,
            token_type="bearer",
            user=UserResponse.model_validate(user)
        )

    async def get_current_user_from_token(self, token: str) -> UserResponse:
        payload = verify_access_token(token)
        user_id = payload.get("sub")
        if not user_id:
            raise UnauthorizedError("Token tidak memiliki identitas pengguna yang valid.")
        
        user = await self.user_repo.get_by_id(int(user_id))
        if not user:
            raise UnauthorizedError("Pengguna pemilik token ini sudah tidak terdaftar.")
            
        return UserResponse.model_validate(user)
