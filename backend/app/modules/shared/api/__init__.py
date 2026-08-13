from fastapi import APIRouter
from app.modules.shared.api.auth import router as auth_router
from app.modules.shared.api.users import router as users_router

shared_router = APIRouter()
shared_router.include_router(auth_router)
shared_router.include_router(users_router)

__all__ = ["shared_router"]
