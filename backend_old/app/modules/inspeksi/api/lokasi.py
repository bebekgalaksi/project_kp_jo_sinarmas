from typing import Annotated, List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.database.session import get_db
from app.core.deps import require_ins_access, require_ins_supervisor
from app.modules.shared.models.user import User
from app.modules.inspeksi.services.lokasi_service import LokasiService
from app.modules.inspeksi.schemas.lokasi import LokasiCreate, LokasiUpdate, LokasiResponse

router = APIRouter(prefix="/lokasi", tags=["Inspeksi - Lokasi"])

def get_lokasi_service(db: AsyncSession = Depends(get_db)) -> LokasiService:
    return LokasiService(db)

@router.post("", response_model=LokasiResponse, status_code=status.HTTP_201_CREATED, summary="Tambah Lokasi Baru")
async def create_lokasi(
    req: LokasiCreate,
    _: Annotated[User, Depends(require_ins_supervisor)],
    svc: Annotated[LokasiService, Depends(get_lokasi_service)]
) -> LokasiResponse:
    return await svc.create_lokasi(req)

@router.get("", response_model=List[LokasiResponse], status_code=status.HTTP_200_OK, summary="Daftar Seluruh Lokasi")
async def get_all_lokasi(
    _: Annotated[User, Depends(require_ins_access)],
    svc: Annotated[LokasiService, Depends(get_lokasi_service)]
) -> List[LokasiResponse]:
    return await svc.get_all_lokasi()

@router.get("/{lokasi_id}", response_model=LokasiResponse, status_code=status.HTTP_200_OK, summary="Detail Lokasi")
async def get_lokasi_detail(
    lokasi_id: int,
    _: Annotated[User, Depends(require_ins_access)],
    svc: Annotated[LokasiService, Depends(get_lokasi_service)]
) -> LokasiResponse:
    return await svc.get_lokasi_by_id(lokasi_id)

@router.put("/{lokasi_id}", response_model=LokasiResponse, status_code=status.HTTP_200_OK, summary="Update Lokasi")
async def update_lokasi(
    lokasi_id: int,
    req: LokasiUpdate,
    _: Annotated[User, Depends(require_ins_supervisor)],
    svc: Annotated[LokasiService, Depends(get_lokasi_service)]
) -> LokasiResponse:
    return await svc.update_lokasi(lokasi_id, req)

@router.delete("/{lokasi_id}", status_code=status.HTTP_200_OK, summary="Hapus Lokasi")
async def delete_lokasi(
    lokasi_id: int,
    _: Annotated[User, Depends(require_ins_supervisor)],
    svc: Annotated[LokasiService, Depends(get_lokasi_service)]
) -> dict:
    await svc.delete_lokasi(lokasi_id)
    return {"status": "success", "message": f"Lokasi dengan ID {lokasi_id} berhasil dihapus."}
