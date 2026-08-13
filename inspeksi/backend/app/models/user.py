from sqlalchemy import Column, Integer, String
from sqlalchemy.dialects.postgresql import ENUM
from sqlalchemy.orm import relationship
from app.database.base import Base

class User(Base):
    __tablename__ = "users"

    user_id = Column(Integer, primary_key=True, index=True)
    nama_lengkap = Column(String(150), nullable=False, index=True)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password = Column(String(255), nullable=False)  # Storing plaintext/password string as requested
    
    # ENUM values matching the DB schema
    role = Column(ENUM("master", "Supervisor", "Inspektor", "User", name="user_role", create_type=False), default="Inspektor", nullable=False)

    # Relationships
    inspeksis = relationship("Inspeksi", back_populates="user", cascade="all, delete-orphan")
    maintenances = relationship("Maintenance", back_populates="user")
