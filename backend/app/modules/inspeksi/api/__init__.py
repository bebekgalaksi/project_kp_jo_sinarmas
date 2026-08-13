from fastapi import APIRouter
from app.modules.inspeksi.api.lokasi import router as lokasi_router
from app.modules.inspeksi.api.inspeksi import router as inspeksi_router, root_inspeksi_router
from app.modules.inspeksi.api.maintenance import router as maintenance_router

ins_router = APIRouter()
ins_router.include_router(lokasi_router)
ins_router.include_router(inspeksi_router)
ins_router.include_router(root_inspeksi_router)
ins_router.include_router(maintenance_router)

__all__ = ["ins_router"]
