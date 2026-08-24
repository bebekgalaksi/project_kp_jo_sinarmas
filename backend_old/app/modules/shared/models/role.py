from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, UniqueConstraint, func
from sqlalchemy.orm import relationship
from app.database.base import Base

class Role(Base):
    __tablename__ = "roles"

    role_id     = Column(Integer, primary_key=True, index=True)
    role_name   = Column(String(50), nullable=False, unique=True)
    module      = Column(String(50), nullable=False)  # "shared" | "fittowork" | "inspeksi"
    description = Column(String(255), nullable=True)

    user_roles  = relationship("UserRole", back_populates="role")


class UserRole(Base):
    __tablename__ = "user_roles"
    __table_args__ = (UniqueConstraint("user_id", "role_id", name="uq_user_role"),)

    user_role_id = Column(Integer, primary_key=True, index=True)
    user_id      = Column(Integer, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False)
    role_id      = Column(Integer, ForeignKey("roles.role_id", ondelete="CASCADE"), nullable=False)
    assigned_at  = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user = relationship("User", back_populates="user_roles")
    role = relationship("Role", back_populates="user_roles")
