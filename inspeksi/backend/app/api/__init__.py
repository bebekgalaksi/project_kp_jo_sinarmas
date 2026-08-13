from fastapi import APIRouter
from app.api.auth import router as auth_router, root_auth_router as root_auth_router
from app.api.users import router as users_router
from app.api.lokasi import router as lokasi_router
from app.api.inspeksi import router as inspeksi_router, root_inspeksi_router as root_inspeksi_router
from app.api.maintenance import router as maintenance_router

api_router = APIRouter(prefix="/api")

api_router.include_router(root_auth_router)
api_router.include_router(root_inspeksi_router)
api_router.include_router(auth_router)
api_router.include_router(lokasi_router)
api_router.include_router(inspeksi_router)
api_router.include_router(maintenance_router)
api_router.include_router(users_router)

__all__ = ["api_router"]
