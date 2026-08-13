from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import engine, Base
from app.routers import auth, lookup, pekerja, kesehatan, rekap, users

# ── Import semua model agar Base.metadata mengenali tabel ────
import app.models  # noqa: F401

app = FastAPI(
    title="Fit to Work API — Sinarmas",
    description=(
        "Backend API untuk sistem pemeriksaan kesehatan pekerja.\n\n"
        "**Role & Akses:**\n"
        "- `petugas_medis` → Data Pekerja + Data Kesehatan + Rekap Kondisi\n"
        "- `ehfs` → Rekap Kondisi saja\n"
        "- `safety` → Data Pekerja saja"
    ),
    version="1.0.0",
)

# ── CORS ──────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ───────────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(lookup.router)
app.include_router(pekerja.router)
app.include_router(kesehatan.router)
app.include_router(rekap.router)
app.include_router(users.router)


# ── Create tables on startup (dev only) ──────────────────────
@app.on_event("startup")
async def on_startup():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)


@app.get("/", tags=["Root"])
async def root():
    return {"message": "Fit to Work API is running 🚀"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=9210, reload=True)
