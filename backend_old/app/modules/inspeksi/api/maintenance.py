from typing import Annotated
from fastapi import APIRouter, Depends, status, Query, File, UploadFile
from app.modules.inspeksi.deps import get_maintenance_service
from app.modules.inspeksi.services.maintenance_service import MaintenanceService
from app.modules.inspeksi.schemas.maintenance import MaintenanceCreate, MaintenanceUpdate, MaintenanceStatusUpdate, MaintenanceResponse, MaintenanceListResponse

router = APIRouter(prefix="/maintenance", tags=["5. Maintenance"])

@router.get("", response_model=MaintenanceListResponse, status_code=status.HTTP_200_OK, summary="Daftar Maintenance")
async def get_daftar_maintenance(
    maint_service: Annotated[MaintenanceService, Depends(get_maintenance_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=100)] = 50
) -> MaintenanceListResponse:
    items = await maint_service.get_daftar_maintenance(skip, limit)
    return MaintenanceListResponse(data=items)

@router.post("", response_model=MaintenanceResponse, status_code=status.HTTP_201_CREATED, summary="Tambah Maintenance Baru")
async def create_maintenance(
    req: MaintenanceCreate,
    maint_service: Annotated[MaintenanceService, Depends(get_maintenance_service)]
) -> MaintenanceResponse:
    return await maint_service.create_maintenance(req)

@router.get("/{id}", response_model=MaintenanceResponse, status_code=status.HTTP_200_OK, summary="Detail Maintenance")
async def get_detail_maintenance(
    id: int,
    maint_service: Annotated[MaintenanceService, Depends(get_maintenance_service)]
) -> MaintenanceResponse:
    return await maint_service.get_detail_maintenance(id)

@router.put("/{id}", response_model=MaintenanceResponse, status_code=status.HTTP_200_OK, summary="Update Tindakan & Status Maintenance")
async def update_tindakan_maintenance(
    id: int,
    req: MaintenanceUpdate,
    maint_service: Annotated[MaintenanceService, Depends(get_maintenance_service)]
) -> MaintenanceResponse:
    return await maint_service.update_maintenance(id, req)

@router.patch("/{id}/status", response_model=MaintenanceResponse, status_code=status.HTTP_200_OK, summary="Mengubah Status Maintenance")
async def patch_status_maintenance(
    id: int,
    req: MaintenanceStatusUpdate,
    maint_service: Annotated[MaintenanceService, Depends(get_maintenance_service)]
) -> MaintenanceResponse:
    return await maint_service.patch_status_maintenance(id, req)

@router.post("/{id}/upload_gambar", response_model=MaintenanceResponse, status_code=status.HTTP_200_OK, summary="Upload Bukti Gambar Hasil Maintenance")
async def upload_gambar_maintenance(
    id: int,
    file: Annotated[UploadFile, File(...)],
    maint_service: Annotated[MaintenanceService, Depends(get_maintenance_service)]
) -> MaintenanceResponse:
    return await maint_service.upload_gambar(id, file)

@router.delete("/{id}", status_code=status.HTTP_200_OK, summary="Menghapus Maintenance")
async def delete_maintenance(
    id: int,
    maint_service: Annotated[MaintenanceService, Depends(get_maintenance_service)]
) -> dict:
    return await maint_service.delete_maintenance(id)



