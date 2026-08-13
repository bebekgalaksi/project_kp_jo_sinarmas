from app.modules.inspeksi.deps import get_maintenance_service
from app.modules.inspeksi.deps import get_inspeksi_service
from typing import Annotated, List, Optional
from datetime import date
from fastapi import APIRouter, Depends, status, Form, File, UploadFile, Query
from app.modules.inspeksi.deps import get_inspeksi_service, get_maintenance_service
from app.modules.inspeksi.services.inspeksi_service import InspeksiService
from app.modules.inspeksi.services.maintenance_service import MaintenanceService
from app.modules.inspeksi.schemas.inspeksi import InspeksiCreate, InspeksiSummaryResponse, InspeksiDetailResponse, InspeksiListResponse
from app.modules.inspeksi.schemas.checklist import (
    EmergencyLampChecklist, EmergencyLampResponse,
    SafetyShowerChecklist, SafetyShowerResponse,
    SpillKitChecklist, SpillKitResponse
)
from app.modules.inspeksi.schemas.temuan import TemuanResponse
from app.modules.inspeksi.schemas.maintenance import MaintenanceCreate, MaintenanceResponse

router = APIRouter(prefix="/inspeksi", tags=["3. & 4. Inspeksi & Checklist"])
root_inspeksi_router = APIRouter(tags=["3. & 4. Inspeksi & Checklist (Frontend Alias)"])

@root_inspeksi_router.post("/add_inspeksi_temuan", response_model=TemuanResponse, status_code=status.HTTP_201_CREATED, summary="Alias Frontend untuk Menambahkan Temuan Inspeksi")
async def add_temuan_alias(
    service: Annotated[InspeksiService, Depends(get_inspeksi_service)],
    inspeksi_id: Annotated[int, Form(description="ID Inspeksi")],
    variabel_inspeksi: Annotated[Optional[str], Form(description="Nama variabel yang menjadi temuan masalah")] = None,
    item_temuan: Annotated[Optional[str], Form(description="Item temuan yang bermasalah (alias)")] = None,
    catatan: Annotated[Optional[str], Form(description="Catatan detail temuan")] = None,
    catatan_temuan: Annotated[Optional[str], Form(description="Catatan detail temuan (alias)")] = None,
    bukti_gambar: Annotated[Optional[UploadFile], File(description="File bukti foto")] = None,
    temuan_id: Annotated[Optional[int], Form(description="ID Temuan dari frontend")] = None
) -> TemuanResponse:
    var_val = variabel_inspeksi or item_temuan or "Temuan Umum"
    cat_val = catatan or catatan_temuan or ""
    return await service.add_temuan(inspeksi_id, var_val, cat_val, bukti_gambar, temuan_id)

@router.post("", response_model=InspeksiSummaryResponse, status_code=status.HTTP_201_CREATED, summary="Membuat Inspeksi Baru")
async def create_inspeksi(
    req: InspeksiCreate,
    service: Annotated[InspeksiService, Depends(get_inspeksi_service)]
) -> InspeksiSummaryResponse:
    return await service.create_inspeksi(req)

@router.put("/{id}/emergency-lamp", response_model=EmergencyLampResponse, status_code=status.HTTP_200_OK, summary="Menyimpan Checklist Emergency Lamp")
async def save_emergency_lamp_checklist(
    id: int,
    req: EmergencyLampChecklist,
    service: Annotated[InspeksiService, Depends(get_inspeksi_service)]
) -> EmergencyLampResponse:
    return await service.save_emergency_lamp_checklist(id, req)

@router.put("/{id}/safety-shower", response_model=SafetyShowerResponse, status_code=status.HTTP_200_OK, summary="Menyimpan Checklist Safety Shower")
async def save_safety_shower_checklist(
    id: int,
    req: SafetyShowerChecklist,
    service: Annotated[InspeksiService, Depends(get_inspeksi_service)]
) -> SafetyShowerResponse:
    return await service.save_safety_shower_checklist(id, req)

@router.put("/{id}/spill-kit", response_model=SpillKitResponse, status_code=status.HTTP_200_OK, summary="Menyimpan Checklist Spill Kit")
async def save_spill_kit_checklist(
    id: int,
    req: SpillKitChecklist,
    service: Annotated[InspeksiService, Depends(get_inspeksi_service)]
) -> SpillKitResponse:
    return await service.save_spill_kit_checklist(id, req)

@router.post("/{id}/temuan", response_model=TemuanResponse, status_code=status.HTTP_201_CREATED, summary="Menambahkan Temuan Inspeksi + Foto Bukti (Multipart)")
async def add_temuan(
    id: int,
    service: Annotated[InspeksiService, Depends(get_inspeksi_service)],
    variabel_inspeksi: Annotated[str, Form(description="Nama variabel yang menjadi temuan masalah")],
    catatan: Annotated[Optional[str], Form(description="Catatan detail kerusakan/problem")] = None,
    bukti_gambar: Annotated[Optional[UploadFile], File(description="File bukti foto")] = None,
    temuan_id: Annotated[Optional[int], Form(description="ID Temuan dari frontend")] = None
) -> TemuanResponse:
    return await service.add_temuan(id, variabel_inspeksi, catatan, bukti_gambar, temuan_id)

@router.get("", response_model=InspeksiListResponse, status_code=status.HTTP_200_OK, summary="Daftar Inspeksi (Ringkas & Filterable)")
async def get_list_inspeksi(
    service: Annotated[InspeksiService, Depends(get_inspeksi_service)],
    page: Annotated[int, Query(ge=1, description="Halaman ke-N")] = 1,
    limit: Annotated[int, Query(ge=1, le=100, description="Jumlah data per halaman")] = 20,
    lokasi: Annotated[Optional[int], Query(description="Filter ID Lokasi")] = None,
    status: Annotated[Optional[str], Query(description="Filter Status Inspeksi (Draft / Selesai)")] = None,
    tanggal: Annotated[Optional[date], Query(description="Filter Tanggal Inspeksi")] = None,
    jenis_inspeksi: Annotated[Optional[str], Query(description="Filter Jenis Inspeksi")] = None
) -> InspeksiListResponse:
    items = await service.list_inspeksi(page, limit, lokasi, status, tanggal, jenis_inspeksi)
    return InspeksiListResponse(data=items)

@router.get("/{id}", response_model=InspeksiDetailResponse, status_code=status.HTTP_200_OK, summary="Detail Hasil Inspeksi Lengkap")
async def get_detail_inspeksi(
    id: int,
    service: Annotated[InspeksiService, Depends(get_inspeksi_service)]
) -> InspeksiDetailResponse:
    return await service.get_detail_inspeksi(id)

@router.post("/{id}/maintenance", response_model=MaintenanceResponse, status_code=status.HTTP_201_CREATED, summary="Membuat Maintenance dari Hasil Inspeksi")
async def create_maintenance_from_inspeksi(
    id: int,
    req: MaintenanceCreate,
    maint_service: Annotated[MaintenanceService, Depends(get_maintenance_service)]
) -> MaintenanceResponse:
    return await maint_service.create_maintenance_from_inspeksi(id, req)

@router.delete("/{id}", status_code=status.HTTP_200_OK, summary="Menghapus Hasil Inspeksi")
async def delete_inspeksi(
    id: int,
    service: Annotated[InspeksiService, Depends(get_inspeksi_service)]
) -> dict:
    return await service.delete_inspeksi(id)





