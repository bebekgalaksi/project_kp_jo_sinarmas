from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from typing import Annotated, Optional, List
from datetime import date
from app.database.session import get_db
from app.core.deps import require_ftw_medis_or_ehfs
from app.modules.shared.models.user import User
from app.modules.fittowork.models.pekerja import FtwPekerja, FtwKesehatan
from app.modules.fittowork.models.lookup import FtwAsal, FtwKaryawan, FtwVendor
from app.modules.fittowork.schemas.pekerja import RekapItem, SummaryResponse

router = APIRouter(prefix="/rekap", tags=["FTW - Rekap Kondisi Pekerja"])

@router.get("", response_model=List[RekapItem], summary="Rekap kondisi semua pekerja")
async def list_rekap(
    _: Annotated[User, Depends(require_ftw_medis_or_ehfs)],
    db: AsyncSession = Depends(get_db),
    area_kerja: Optional[str] = Query(None),
    status_kondisi: Optional[str] = Query(None),
    tanggal_dari: Optional[date] = Query(None),
    tanggal_sampai: Optional[date] = Query(None),
):
    query = (
        select(FtwPekerja.pekerja_id, FtwPekerja.nama_pekerja, FtwPekerja.area_kerja,
               FtwPekerja.nama_pekerjaan, FtwPekerja.submitted_at,
               FtwAsal.nama_asal.label("asal_nama"), FtwVendor.nama_vendor.label("vendor_nama"),
               FtwKaryawan.tipe_karyawan.label("karyawan_tipe"),
               FtwKesehatan.status_kondisi, FtwKesehatan.tekanan_darah, FtwKesehatan.suhu,
               FtwKesehatan.nadi, FtwKesehatan.spo2, FtwKesehatan.romberg_test,
               FtwKesehatan.penyakit_sekarang, FtwKesehatan.riwayat_penyakit,
               FtwKesehatan.petugas_medis, FtwKesehatan.status_dilengkapi,
               FtwKesehatan.submitted_at.label("kesehatan_submitted_at"))
        .outerjoin(FtwKesehatan, FtwPekerja.pekerja_id == FtwKesehatan.pekerja_id)
        .outerjoin(FtwAsal, FtwPekerja.asal_id == FtwAsal.asal_id)
        .outerjoin(FtwVendor, FtwPekerja.vendor_id == FtwVendor.vendor_id)
        .outerjoin(FtwKaryawan, FtwPekerja.karyawan_id == FtwKaryawan.karyawan_id)
        .order_by(FtwPekerja.submitted_at.desc())
    )
    conds = []
    if area_kerja: conds.append(FtwPekerja.area_kerja.ilike(f"%{area_kerja}%"))
    if status_kondisi: conds.append(FtwKesehatan.status_kondisi == status_kondisi)
    if tanggal_dari: conds.append(FtwPekerja.submitted_at >= tanggal_dari)
    if tanggal_sampai: conds.append(FtwPekerja.submitted_at <= tanggal_sampai)
    if conds: query = query.where(and_(*conds))
    rows = (await db.execute(query)).mappings().all()
    return [RekapItem(
        pekerja_id=r["pekerja_id"], nama_pekerja=r["nama_pekerja"],
        area_kerja=r.get("area_kerja"), nama_pekerjaan=r.get("nama_pekerjaan"),
        submitted_at=str(r["submitted_at"]) if r.get("submitted_at") else None,
        asal_nama=r.get("asal_nama"), vendor_nama=r.get("vendor_nama"),
        karyawan_tipe=r.get("karyawan_tipe"), status_kondisi=r.get("status_kondisi"),
        tekanan_darah=r.get("tekanan_darah"), suhu=r.get("suhu"), nadi=r.get("nadi"),
        spo2=r.get("spo2"), romberg_test=r.get("romberg_test"),
        penyakit_sekarang=r.get("penyakit_sekarang"), riwayat_penyakit=r.get("riwayat_penyakit"),
        petugas_medis=r.get("petugas_medis"), status_dilengkapi=r.get("status_dilengkapi"),
        kesehatan_submitted_at=str(r["kesehatan_submitted_at"]) if r.get("kesehatan_submitted_at") else None,
    ) for r in rows]

@router.get("/summary", response_model=SummaryResponse, summary="Statistik ringkasan kondisi pekerja")
async def rekap_summary(
    _: Annotated[User, Depends(require_ftw_medis_or_ehfs)],
    db: AsyncSession = Depends(get_db),
    tanggal_dari: Optional[date] = Query(None),
    tanggal_sampai: Optional[date] = Query(None),
):
    conds = []
    if tanggal_dari: conds.append(FtwPekerja.submitted_at >= tanggal_dari)
    if tanggal_sampai: conds.append(FtwPekerja.submitted_at <= tanggal_sampai)
    tq = select(func.count(FtwPekerja.pekerja_id))
    if conds: tq = tq.where(and_(*conds))
    total = (await db.execute(tq)).scalar() or 0
    async def cnt(val):
        q = (select(func.count(FtwPekerja.pekerja_id))
             .join(FtwKesehatan, FtwPekerja.pekerja_id == FtwKesehatan.pekerja_id)
             .where(FtwKesehatan.status_kondisi == val))
        if conds: q = q.where(and_(*conds))
        return (await db.execute(q)).scalar() or 0
    fit = await cnt("Fit"); unfit = await cnt("Unfit"); monitor = await cnt("Monitor")
    return SummaryResponse(total_pekerja=total, fit=fit, unfit=unfit, monitor=monitor, belum_diperiksa=max(total-fit-unfit-monitor,0))
