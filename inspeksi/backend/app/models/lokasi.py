from sqlalchemy import Column, Integer, String
from sqlalchemy.orm import relationship
from app.database.base import Base

class Lokasi(Base):
    __tablename__ = "lokasi"

    lokasi_id = Column(Integer, primary_key=True, index=True)
    nama_lokasi = Column(String(150), nullable=False)
    id_lokasi = Column(String(50), unique=False, index=True, nullable=True, default="0")

    # Relationships
    inspeksis = relationship("Inspeksi", back_populates="lokasi")
