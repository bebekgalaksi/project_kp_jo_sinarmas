from typing import Annotated
from fastapi import APIRouter, Depends, status
from app.core.deps import get_lokasi_service
from app.services.lokasi_service import LokasiService
from app.schemas.lokasi import LokasiCreate, LokasiUpdate, LokasiResponse, LokasiListResponse

router = APIRouter(prefix="/lokasi", tags=["2. Daftar Lokasi"])

@router.get("", response_model=LokasiListResponse, status_code=status.HTTP_200_OK, summary="Mengembalikan Seluruh Lokasi")
async def get_daftar_lokasi(
    lokasi_service: Annotated[LokasiService, Depends(get_lokasi_service)]
) -> LokasiListResponse:
    items = await lokasi_service.get_daftar_lokasi()
    return LokasiListResponse(data=items)

@router.post("", response_model=LokasiResponse, status_code=status.HTTP_201_CREATED, summary="Menambahkan Lokasi Baru")
async def create_lokasi(
    req: LokasiCreate,
    lokasi_service: Annotated[LokasiService, Depends(get_lokasi_service)]
) -> LokasiResponse:
    return await lokasi_service.create_lokasi(req)

@router.put("/{id}", response_model=LokasiResponse, status_code=status.HTTP_200_OK, summary="Mengubah Data Lokasi")
async def update_lokasi(
    id: int,
    req: LokasiUpdate,
    lokasi_service: Annotated[LokasiService, Depends(get_lokasi_service)]
) -> LokasiResponse:
    return await lokasi_service.update_lokasi(id, req)

@router.delete("/{id}", status_code=status.HTTP_200_OK, summary="Menghapus Lokasi")
async def delete_lokasi(
    id: int,
    lokasi_service: Annotated[LokasiService, Depends(get_lokasi_service)]
) -> dict:
    return await lokasi_service.delete_lokasi(id)
