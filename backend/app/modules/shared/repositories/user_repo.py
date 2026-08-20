from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from sqlalchemy.orm import selectinload
from app.modules.shared.models.user import User
from app.modules.shared.models.role import Role, UserRole

class UserRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, user_id: int) -> Optional[User]:
        result = await self.db.execute(
            select(User).where(User.user_id == user_id)
            .options(selectinload(User.user_roles).selectinload(UserRole.role))
        )
        return result.scalar_one_or_none()

    async def get_by_nama_lengkap(self, nama_lengkap: str) -> Optional[User]:
        result = await self.db.execute(
            select(User).where(User.nama_lengkap == nama_lengkap)
            .options(selectinload(User.user_roles).selectinload(UserRole.role))
        )
        return result.scalar_one_or_none()

    async def get_by_email_or_name(self, identifier: str) -> Optional[User]:
        result = await self.db.execute(
            select(User)
            .where(or_(User.email == identifier, User.nama_lengkap == identifier))
            .options(selectinload(User.user_roles).selectinload(UserRole.role))
        )
        return result.scalars().first()

    async def get_by_email(self, email: str) -> Optional[User]:
        result = await self.db.execute(
            select(User).where(User.email == email)
            .options(selectinload(User.user_roles).selectinload(UserRole.role))
        )
        return result.scalar_one_or_none()

    async def get_all(self, skip: int = 0, limit: int = 1000, search: Optional[str] = None) -> tuple[List[User], int]:
        from sqlalchemy import func
        query = select(User)
        
        if search:
            search_pattern = f"%{search}%"
            query = query.where(
                or_(
                    User.nama_lengkap.ilike(search_pattern),
                    User.email.ilike(search_pattern)
                )
            )

        # Get total count
        count_query = select(func.count()).select_from(query.subquery())
        total = await self.db.scalar(count_query)

        # Get paginated data
        result = await self.db.execute(
            query.order_by(User.user_id)
            .options(selectinload(User.user_roles).selectinload(UserRole.role))
            .offset(skip)
            .limit(limit)
        )
        return list(result.scalars().all()), total

    async def get_roles_by_names(self, role_names: List[str]) -> List[Role]:
        result = await self.db.execute(
            select(Role).where(Role.role_name.in_(role_names))
        )
        return list(result.scalars().all())

    async def create(self, user: User, roles: List[Role]) -> User:
        self.db.add(user)
        await self.db.flush()
        for role in roles:
            self.db.add(UserRole(user_id=user.user_id, role_id=role.role_id))
        return user

    async def update_roles(self, user: User, roles: List[Role]) -> User:
        """Ganti semua role user dengan role baru."""
        # Hapus role lama
        existing = await self.db.execute(
            select(UserRole).where(UserRole.user_id == user.user_id)
        )
        for ur in existing.scalars().all():
            await self.db.delete(ur)
        await self.db.flush()
        # Tambah role baru
        for role in roles:
            self.db.add(UserRole(user_id=user.user_id, role_id=role.role_id))
        return user

    async def delete(self, user_id: int) -> bool:
        user = await self.get_by_id(user_id)
        if not user:
            return False
        await self.db.delete(user)
        return True
