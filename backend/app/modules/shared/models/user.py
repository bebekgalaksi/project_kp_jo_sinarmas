from sqlalchemy import Column, Integer, String, Boolean, DateTime, func
from sqlalchemy.orm import relationship
from app.database.base import Base

class User(Base):
    __tablename__ = "users"

    user_id      = Column(Integer, primary_key=True, index=True)
    nama_lengkap = Column(String(150), nullable=False, unique=True, index=True)
    email        = Column(String(150), unique=True, nullable=True, index=True)
    password     = Column(String(255), nullable=False)
    is_active    = Column(Boolean, nullable=False, default=True)
    created_at   = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at   = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    user_roles      = relationship("UserRole", back_populates="user", cascade="all, delete-orphan")
    inspeksis       = relationship("InsInspeksi", back_populates="user", cascade="all, delete-orphan")
    maintenances    = relationship("InsMaintenance", back_populates="user")
