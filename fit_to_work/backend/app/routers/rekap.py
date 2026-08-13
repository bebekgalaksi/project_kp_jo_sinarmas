from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from typing import Optional
from datetime import date
from pydantic import BaseModel

from app.database import get_db
from app.models.pekerja import Pekerja
from app.models.kesehatan import Kesehatan
from app.models.user import User
from app.models.lookup import Asal, Karyawan, Vendor
from app.dependencies.auth import require_medis_or_ehfs

router = APIRouter(prefix="/rekap", tags=["Rekap Kondisi Pekerja"])

# ── Akses: Petugas Medis + EHFS ──────────────────────────────


class RekapItem(BaseModel):
    pekerja_id: int
    nama_pekerja: str
    area_kerja: Optional[str] = None
    nama_pekerjaan: Optional[str] = None
    submitted_at: Optional[str] = None
    asal_nama: Optional[str] = None
    vendor_nama: Optional[str] = None
    karyawan_tipe: Optional[str] = None
    status_kondisi: Optional[str] = None
    tekanan_darah: Optional[str] = None
    suhu: Optional[float] = None
    nadi: Optional[int] = None
    spo2: Optional[int] = None
    romberg_test: Optional[str] = None
    penyakit_sekarang: Optional[str] = None
    riwayat_penyakit: Optional[str] = None
    petugas_medis: Optional[str] = None
    status_dilengkapi: Optional[bool] = None
    kesehatan_submitted_at: Optional[str] = None


class SummaryResponse(BaseModel):
    total_pekerja: int
    fit: int
    unfit: int
    monitor: int
    belum_diperiksa: int


@router.get(
    "",
    response_model=list[RekapItem],
    summary="Rekap kondisi semua pekerja",
)
async def list_rekap(
    area_kerja: Optional[str] = Query(None, description="Filter area kerja"),
    status_kondisi: Optional[str] = Query(None, description="Filter status kondisi: Fit | Unfit | Monitor"),
    tanggal_dari: Optional[date] = Query(None, description="Filter dari tanggal submitted"),
    tanggal_sampai: Optional[date] = Query(None, description="Filter sampai tanggal submitted"),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_medis_or_ehfs),
):
    """
    Menampilkan rekap kondisi pekerja hasil join tabel pekerja + kesehatan.
    Bisa difilter berdasarkan area kerja, status kondisi, dan rentang tanggal.
    """
    # Join pekerja LEFT JOIN kesehatan
    query = (
        select(
            Pekerja.pekerja_id,
            Pekerja.nama_pekerja,
            Pekerja.area_kerja,
            Pekerja.nama_pekerjaan,
            Pekerja.submitted_at,
            Asal.nama_asal.label("asal_nama"),
            Vendor.nama_vendor.label("vendor_nama"),
            Karyawan.tipe_karyawan.label("karyawan_tipe"),
            Kesehatan.status_kondisi,
            Kesehatan.tekanan_darah,
            Kesehatan.suhu,
            Kesehatan.nadi,
            Kesehatan.spo2,
            Kesehatan.romberg_test,
            Kesehatan.penyakit_sekarang,
            Kesehatan.riwayat_penyakit,
            Kesehatan.petugas_medis,
            Kesehatan.status_dilengkapi,
            Kesehatan.submitted_at.label("kesehatan_submitted_at"),
        )
        .outerjoin(Kesehatan, Pekerja.pekerja_id == Kesehatan.pekerja_id)
        .outerjoin(Asal, Pekerja.asal_id == Asal.asal_id)
        .outerjoin(Vendor, Pekerja.vendor_id == Vendor.vendor_id)
        .outerjoin(Karyawan, Pekerja.karyawan_id == Karyawan.karyawan_id)
        .order_by(Pekerja.submitted_at.desc())
    )

    conditions = []
    if area_kerja:
        conditions.append(Pekerja.area_kerja.ilike(f"%{area_kerja}%"))
    if status_kondisi:
        conditions.append(Kesehatan.status_kondisi == status_kondisi)
    if tanggal_dari:
        conditions.append(Pekerja.submitted_at >= tanggal_dari)
    if tanggal_sampai:
        conditions.append(Pekerja.submitted_at <= tanggal_sampai)
    if conditions:
        query = query.where(and_(*conditions))

    result = await db.execute(query)
    rows = result.mappings().all()

    return [
        RekapItem(
            pekerja_id=row["pekerja_id"],
            nama_pekerja=row["nama_pekerja"],
            area_kerja=row.get("area_kerja"),
            nama_pekerjaan=row.get("nama_pekerjaan"),
            submitted_at=str(row["submitted_at"]) if row.get("submitted_at") else None,
            asal_nama=row.get("asal_nama"),
            vendor_nama=row.get("vendor_nama"),
            karyawan_tipe=row.get("karyawan_tipe"),
            status_kondisi=row.get("status_kondisi"),
            tekanan_darah=row.get("tekanan_darah"),
            suhu=row.get("suhu"),
            nadi=row.get("nadi"),
            spo2=row.get("spo2"),
            romberg_test=row.get("romberg_test"),
            penyakit_sekarang=row.get("penyakit_sekarang"),
            riwayat_penyakit=row.get("riwayat_penyakit"),
            petugas_medis=row.get("petugas_medis"),
            status_dilengkapi=row.get("status_dilengkapi"),
            kesehatan_submitted_at=str(row["kesehatan_submitted_at"]) if row.get("kesehatan_submitted_at") else None,
        )
        for row in rows
    ]


@router.get(
    "/summary",
    response_model=SummaryResponse,
    summary="Statistik ringkasan kondisi pekerja",
)
async def rekap_summary(
    tanggal_dari: Optional[date] = Query(None),
    tanggal_sampai: Optional[date] = Query(None),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_medis_or_ehfs),
):
    """
    Menampilkan jumlah pekerja per status kondisi:
    Fit, Unfit, Monitor, dan Belum Diperiksa.
    """
    conditions = []
    if tanggal_dari:
        conditions.append(Pekerja.submitted_at >= tanggal_dari)
    if tanggal_sampai:
        conditions.append(Pekerja.submitted_at <= tanggal_sampai)

    # Total pekerja
    total_q = select(func.count(Pekerja.pekerja_id))
    if conditions:
        total_q = total_q.where(and_(*conditions))
    total_result = await db.execute(total_q)
    total = total_result.scalar() or 0

    # Hitung per status kondisi via join
    for label, val in [("Fit", "Fit"), ("Unfit", "Unfit"), ("Monitor", "Monitor")]:
        pass  # handled below

    async def count_status(status_val: str) -> int:
        q = (
            select(func.count(Pekerja.pekerja_id))
            .join(Kesehatan, Pekerja.pekerja_id == Kesehatan.pekerja_id)
            .where(Kesehatan.status_kondisi == status_val)
        )
        if conditions:
            q = q.where(and_(*conditions))
        r = await db.execute(q)
        return r.scalar() or 0

    fit_count = await count_status("Fit")
    unfit_count = await count_status("Unfit")
    monitor_count = await count_status("Monitor")
    belum = total - fit_count - unfit_count - monitor_count

    return SummaryResponse(
        total_pekerja=total,
        fit=fit_count,
        unfit=unfit_count,
        monitor=monitor_count,
        belum_diperiksa=max(belum, 0),
    )


@router.get(
    "/{pekerja_id}",
    response_model=RekapItem,
    summary="Rekap kondisi satu pekerja",
)
async def rekap_by_pekerja(
    pekerja_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_medis_or_ehfs),
):
    query = (
        select(
            Pekerja.pekerja_id,
            Pekerja.nama_pekerja,
            Pekerja.area_kerja,
            Pekerja.nama_pekerjaan,
            Pekerja.submitted_at,
            Asal.nama_asal.label("asal_nama"),
            Vendor.nama_vendor.label("vendor_nama"),
            Karyawan.tipe_karyawan.label("karyawan_tipe"),
            Kesehatan.status_kondisi,
            Kesehatan.tekanan_darah,
            Kesehatan.suhu,
            Kesehatan.nadi,
            Kesehatan.spo2,
            Kesehatan.romberg_test,
            Kesehatan.penyakit_sekarang,
            Kesehatan.riwayat_penyakit,
            Kesehatan.petugas_medis,
            Kesehatan.status_dilengkapi,
            Kesehatan.submitted_at.label("kesehatan_submitted_at"),
        )
        .outerjoin(Kesehatan, Pekerja.pekerja_id == Kesehatan.pekerja_id)
        .outerjoin(Asal, Pekerja.asal_id == Asal.asal_id)
        .outerjoin(Vendor, Pekerja.vendor_id == Vendor.vendor_id)
        .outerjoin(Karyawan, Pekerja.karyawan_id == Karyawan.karyawan_id)
        .where(Pekerja.pekerja_id == pekerja_id)
    )
    result = await db.execute(query)
    row = result.mappings().first()

    if not row:
        from fastapi import HTTPException, status as http_status
        raise HTTPException(status_code=http_status.HTTP_404_NOT_FOUND, detail="Pekerja tidak ditemukan.")

    return RekapItem(
        pekerja_id=row["pekerja_id"],
        nama_pekerja=row["nama_pekerja"],
        area_kerja=row.get("area_kerja"),
        nama_pekerjaan=row.get("nama_pekerjaan"),
        submitted_at=str(row["submitted_at"]) if row.get("submitted_at") else None,
        asal_nama=row.get("asal_nama"),
        vendor_nama=row.get("vendor_nama"),
        karyawan_tipe=row.get("karyawan_tipe"),
        status_kondisi=row.get("status_kondisi"),
        tekanan_darah=row.get("tekanan_darah"),
        suhu=row.get("suhu"),
        nadi=row.get("nadi"),
        spo2=row.get("spo2"),
        romberg_test=row.get("romberg_test"),
        penyakit_sekarang=row.get("penyakit_sekarang"),
        riwayat_penyakit=row.get("riwayat_penyakit"),
        petugas_medis=row.get("petugas_medis"),
        status_dilengkapi=row.get("status_dilengkapi"),
        kesehatan_submitted_at=str(row["kesehatan_submitted_at"]) if row.get("kesehatan_submitted_at") else None,
    )
