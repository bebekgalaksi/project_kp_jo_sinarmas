from sqlalchemy import Column, Integer, String, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.database.base import Base

class InspeksiTemuan(Base):
    __tablename__ = "inspeksi_temuan"

    temuan_id = Column(Integer, primary_key=True, index=True)
    inspeksi_id = Column(Integer, ForeignKey("inspeksi.inspeksi_id", ondelete="CASCADE"), nullable=False, index=True)
    variabel_inspeksi = Column(String(255), nullable=False)
    catatan = Column(Text, nullable=True)
    bukti_gambar = Column(String(255), nullable=True)  # Menyimpan nama file gambar yang di-upload

    inspeksi = relationship("Inspeksi", back_populates="temuans")
