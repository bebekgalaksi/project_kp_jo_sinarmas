from fastapi import APIRouter
from app.modules.fittowork.api.lookup import router as lookup_router
from app.modules.fittowork.api.pekerja import router as pekerja_router
from app.modules.fittowork.api.kesehatan import router as kesehatan_router
from app.modules.fittowork.api.rekap import router as rekap_router

ftw_router = APIRouter(prefix="/fittowork")
ftw_router.include_router(lookup_router)
ftw_router.include_router(pekerja_router)
ftw_router.include_router(kesehatan_router)
ftw_router.include_router(rekap_router)

__all__ = ["ftw_router"]
