from sqlalchemy import Column, Integer, String
from app.database import Base


class Asal(Base):
    __tablename__ = "asal"

    asal_id = Column(Integer, primary_key=True, index=True)
    nama_asal = Column(String(100), nullable=False)


class Karyawan(Base):
    __tablename__ = "karyawan"

    karyawan_id = Column(Integer, primary_key=True, index=True)
    tipe_karyawan = Column(String(100), nullable=False)


class Vendor(Base):
    __tablename__ = "vendor"

    vendor_id = Column(Integer, primary_key=True, index=True)
    nama_vendor = Column(String(150), nullable=False)


class Pekerjaan(Base):
    __tablename__ = "pekerjaan"

    pekerjaan_id = Column(Integer, primary_key=True, index=True)
    jenis_pekerjaan = Column(String(150), nullable=False)
