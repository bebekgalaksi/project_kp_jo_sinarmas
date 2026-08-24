from sqlalchemy import Column, Integer, String
from app.database.base import Base

class FtwAsal(Base):
    __tablename__ = "ftw_asal"
    asal_id   = Column(Integer, primary_key=True, index=True)
    nama_asal = Column(String(100), nullable=False)

class FtwKaryawan(Base):
    __tablename__ = "ftw_karyawan"
    karyawan_id   = Column(Integer, primary_key=True, index=True)
    tipe_karyawan = Column(String(100), nullable=False)

class FtwVendor(Base):
    __tablename__ = "ftw_vendor"
    vendor_id   = Column(Integer, primary_key=True, index=True)
    nama_vendor = Column(String(150), nullable=False)

class FtwPekerjaan(Base):
    __tablename__ = "ftw_pekerjaan"
    pekerjaan_id    = Column(Integer, primary_key=True, index=True)
    jenis_pekerjaan = Column(String(150), nullable=False)
