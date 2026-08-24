from typing import List
from sqlalchemy.ext.asyncio import AsyncSession
from app.modules.shared.repositories.user_repo import UserRepository
from app.modules.shared.models.user import User
from app.modules.shared.schemas.user import UserResponse, UserCreate, UserUpdate, LoginRequest, TokenResponse, ProfileUpdateRequest
from app.core.security import create_access_token, verify_password_plaintext
from app.core.exceptions import UnauthorizedError, ConflictError, NotFoundError, ForbiddenError

RESET_REQUIRED_MARKER = "RESET_REQUIRED"

def _build_user_response(user: User) -> UserResponse:
    roles = [ur.role.role_name for ur in user.user_roles if ur.role]
    modules = set()
    for r in roles:
        if r == "superadmin":
            modules.update(["fittowork", "inspeksi"])
        elif r.startswith("ftw_"):
            modules.add("fittowork")
        elif r.startswith("ins_"):
            modules.add("inspeksi")
    return UserResponse(
        user_id=user.user_id,
        nama_lengkap=user.nama_lengkap,
        email=user.email,
        is_active=user.is_active,
        roles=roles,
        modules=sorted(list(modules)),
    )


class AuthService:
    def __init__(self, db: AsyncSession):
        self.user_repo = UserRepository(db)

    async def login(self, req: LoginRequest) -> TokenResponse:
        user = await self.user_repo.get_by_nama_lengkap(req.nama_lengkap)
        if not user:
            raise UnauthorizedError("Nama pengguna atau kata sandi tidak cocok.")
        if not user.is_active:
            raise UnauthorizedError("Akun tidak aktif. Hubungi administrator.")
        if not verify_password_plaintext(req.password, user.password):
            raise UnauthorizedError("Nama pengguna atau kata sandi tidak cocok.")
        token = create_access_token(subject=user.user_id)
        return TokenResponse(access_token=token, token_type="bearer", user=_build_user_response(user))

    async def get_me(self, user: User) -> UserResponse:
        return _build_user_response(user)

    async def update_profile(self, user: User, req: ProfileUpdateRequest, db: AsyncSession) -> UserResponse:
        # Check duplicate if changing nama_lengkap
        if req.nama_lengkap and req.nama_lengkap != user.nama_lengkap:
            existing = await self.user_repo.get_by_nama_lengkap(req.nama_lengkap)
            if existing:
                raise ConflictError(f"Nama lengkap '{req.nama_lengkap}' sudah digunakan.")
            user.nama_lengkap = req.nama_lengkap
            
        if req.email is not None:
            user.email = req.email
            
        if req.password and req.password.strip():
            user.password = req.password

        await db.commit()
        await db.refresh(user)
        # Reload with relationships
        user_reloaded = await self.user_repo.get_by_id(user.user_id)
        return _build_user_response(user_reloaded)


class UserService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.user_repo = UserRepository(db)

    async def create_user(self, req: UserCreate) -> UserResponse:
        # Validasi duplikat nama_lengkap (login identifier)
        existing = await self.user_repo.get_by_nama_lengkap(req.nama_lengkap)
        if existing:
            raise ConflictError(f"Nama lengkap '{req.nama_lengkap}' sudah digunakan. Gunakan nama lain atau tambahkan pembeda.")
        if req.email:
            existing_email = await self.user_repo.get_by_email(req.email)
            if existing_email:
                raise ConflictError(f"Email '{req.email}' sudah terdaftar.")

        # Validasi roles
        if not req.roles:
            raise ConflictError("User harus memiliki minimal satu role.")
        roles = await self.user_repo.get_roles_by_names(req.roles)
        found_names = {r.role_name for r in roles}
        missing = set(req.roles) - found_names
        if missing:
            raise NotFoundError(f"Role tidak ditemukan: {', '.join(missing)}")

        user = User(
            nama_lengkap=req.nama_lengkap,
            email=req.email or None,
            password=req.password,
            is_active=True,
        )
        await self.user_repo.create(user, roles)
        await self.db.commit()
        await self.db.refresh(user)
        # Reload dengan roles
        user = await self.user_repo.get_by_id(user.user_id)
        return _build_user_response(user)

    async def get_all_users(self, skip: int = 0, limit: int = 100, search: str = None) -> dict:
        users, total = await self.user_repo.get_all(skip=skip, limit=limit, search=search)
        data = [_build_user_response(u) for u in users]
        return {
            "data": data,
            "total": total,
            "page": (skip // limit) + 1 if limit > 0 else 1,
            "size": limit
        }

    async def get_user_by_id(self, user_id: int) -> UserResponse:
        user = await self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError(f"User dengan ID {user_id}")
        return _build_user_response(user)

    async def update_user(self, user_id: int, req: UserUpdate, current_user: User) -> UserResponse:
        user = await self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError(f"User dengan ID {user_id}")

        # Validasi duplikat nama_lengkap jika diganti
        if req.nama_lengkap and req.nama_lengkap != user.nama_lengkap:
            existing = await self.user_repo.get_by_nama_lengkap(req.nama_lengkap)
            if existing:
                raise ConflictError(f"Nama lengkap '{req.nama_lengkap}' sudah digunakan.")

        if req.nama_lengkap is not None:
            user.nama_lengkap = req.nama_lengkap
        if req.email is not None:
            user.email = req.email
        if req.password and req.password.strip():
            user.password = req.password
        if req.is_active is not None:
            user.is_active = req.is_active
        if req.roles is not None:
            roles = await self.user_repo.get_roles_by_names(req.roles)
            await self.user_repo.update_roles(user, roles)

        await self.db.commit()
        user = await self.user_repo.get_by_id(user_id)
        return _build_user_response(user)

    async def delete_user(self, user_id: int, current_user: User) -> bool:
        if current_user.user_id == user_id:
            raise ForbiddenError("Tidak dapat menghapus akun Anda sendiri.")
        user = await self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError(f"User dengan ID {user_id}")
        deleted = await self.user_repo.delete(user_id)
        await self.db.commit()
        return deleted

    async def change_password(self, user_id: int, new_password: str) -> UserResponse:
        user = await self.user_repo.get_by_id(user_id)
        if not user:
            raise NotFoundError(f"User dengan ID {user_id}")
        user.password = new_password
        await self.db.commit()
        return _build_user_response(user)
