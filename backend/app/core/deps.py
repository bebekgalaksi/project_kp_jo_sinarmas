# ─── Core Dependencies & RBAC ────────────────────────────────
# Semua dependency injection dan RBAC terpusat di sini.
# Setiap endpoint modul menggunakan Depends() dari file ini.
#
# Logika akses modul:
#   - superadmin        → bisa akses SEMUA modul
#   - ftw_* roles       → hanya modul Fit to Work
#   - ins_* roles       → hanya modul Inspeksi
#   - Satu user bisa punya lebih dari satu role via tabel user_roles
from typing import Annotated, List
from fastapi import Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.database.session import get_db
from app.core.security import verify_access_token
from app.core.exceptions import UnauthorizedError, ForbiddenError
from app.modules.shared.models.user import User
from app.modules.shared.models.role import Role, UserRole

security_bearer = HTTPBearer(
    auto_error=False,
    description="Masukkan JWT Access Token: Bearer <token>"
)

# ── Helper: Ambil user aktif dari token ───────────────────────

async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(security_bearer)],
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    Dependency utama: verifikasi JWT → ambil user + roles dari DB.
    Digunakan sebagai base untuk semua dependency RBAC di bawah.
    """
    if not credentials or not credentials.credentials:
        raise UnauthorizedError("Header Authorization dengan Bearer Token diperlukan.")

    payload = verify_access_token(credentials.credentials)
    user_id = payload.get("sub")
    if not user_id:
        raise UnauthorizedError("Token tidak memiliki identitas pengguna yang valid.")

    # Load user sekaligus roles-nya (eager load)
    result = await db.execute(
        select(User)
        .where(User.user_id == int(user_id))
        .where(User.is_active == True)
        .options(selectinload(User.user_roles).selectinload(UserRole.role))
    )
    user = result.scalar_one_or_none()
    if not user:
        raise UnauthorizedError("Pengguna tidak ditemukan atau tidak aktif.")
    return user


def get_user_role_names(user: User) -> List[str]:
    """Ambil daftar nama role dari user (via relasi user_roles)."""
    return [ur.role.role_name for ur in user.user_roles if ur.role]


def _require_roles(user: User, allowed_roles: List[str]) -> User:
    """Cek apakah user punya setidaknya satu dari role yang diizinkan."""
    user_roles = get_user_role_names(user)
    if not any(r in allowed_roles for r in user_roles):
        raise ForbiddenError(
            f"Akses ditolak. Role Anda ({', '.join(user_roles) or 'none'}) "
            f"tidak diizinkan untuk fitur ini."
        )
    return user


# ── RBAC Dependencies — Shared / Admin ───────────────────────

async def require_superadmin(
    current_user: Annotated[User, Depends(get_current_user)]
) -> User:
    """Hanya Superadmin."""
    return _require_roles(current_user, ["superadmin"])


# ── RBAC Dependencies — Fit to Work Module ───────────────────

FTW_ALL_ROLES = ["superadmin", "ftw_petugas_medis", "ftw_ehfs", "ftw_safety"]

async def require_ftw_access(
    current_user: Annotated[User, Depends(get_current_user)]
) -> User:
    """Semua user yang punya akses ke modul Fit to Work."""
    return _require_roles(current_user, FTW_ALL_ROLES)

async def require_ftw_petugas_medis(
    current_user: Annotated[User, Depends(get_current_user)]
) -> User:
    """FTW: Petugas Medis + Superadmin."""
    return _require_roles(current_user, ["superadmin", "ftw_petugas_medis"])

async def require_ftw_medis_or_safety(
    current_user: Annotated[User, Depends(get_current_user)]
) -> User:
    """FTW: Petugas Medis + Safety + Superadmin (untuk Data Pekerja)."""
    return _require_roles(current_user, ["superadmin", "ftw_petugas_medis", "ftw_safety"])

async def require_ftw_medis_or_ehfs(
    current_user: Annotated[User, Depends(get_current_user)]
) -> User:
    """FTW: Petugas Medis + EHFS + Superadmin (untuk Rekap)."""
    return _require_roles(current_user, ["superadmin", "ftw_petugas_medis", "ftw_ehfs"])


# ── RBAC Dependencies — Inspeksi Module ──────────────────────

INS_ALL_ROLES = ["superadmin", "ins_supervisor", "ins_inspektor", "ins_user"]

async def require_ins_access(
    current_user: Annotated[User, Depends(get_current_user)]
) -> User:
    """Semua user yang punya akses ke modul Inspeksi."""
    return _require_roles(current_user, INS_ALL_ROLES)

async def require_ins_supervisor(
    current_user: Annotated[User, Depends(get_current_user)]
) -> User:
    """Inspeksi: Supervisor + Superadmin (untuk manajemen lokasi & user)."""
    return _require_roles(current_user, ["superadmin", "ins_supervisor"])

async def require_ins_inspektor_up(
    current_user: Annotated[User, Depends(get_current_user)]
) -> User:
    """Inspeksi: Inspektor + Supervisor + Superadmin (untuk checklist & maintenance)."""
    return _require_roles(current_user, ["superadmin", "ins_supervisor", "ins_inspektor"])
