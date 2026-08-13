from typing import Optional
from sqlalchemy import select, or_
from app.models.user import User
from app.repositories.base import BaseRepository

class UserRepository(BaseRepository[User]):
    def __init__(self, db):
        super().__init__(User, db)

    async def get_by_email(self, email: str) -> Optional[User]:
        result = await self.db.execute(select(User).where(User.email == email))
        return result.scalars().first()

    async def get_by_nama_lengkap(self, nama_lengkap: str) -> Optional[User]:
        result = await self.db.execute(select(User).where(User.nama_lengkap == nama_lengkap))
        return result.scalars().first()

    async def get_by_email_or_name(self, identifier: str) -> Optional[User]:
        result = await self.db.execute(
            select(User).where(or_(User.email == identifier, User.nama_lengkap == identifier))
        )
        return result.scalars().first()
