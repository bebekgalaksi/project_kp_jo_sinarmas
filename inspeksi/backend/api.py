import os
import re
import asyncio
import requests
import psycopg2
import uvicorn
from fastapi import FastAPI, APIRouter, status, HTTPException, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel
from psycopg2.extras import RealDictCursor
from datetime import datetime
from datetime import date


# ==========================================
# KONFIGURASI AWAL (APP, CORS, DB, UTILS)
# ==========================================

# Model schema input untuk Add Inspeksi
class AddInspeksiRequest(BaseModel):
    user_id: int
    lokasi_id: int
    jenis_inspeksi: str
    status_inspeksi: str

app = FastAPI(
    title="INSPEKSI",
    description="FastAPI Website for Inspeksi",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_CONFIG = {
    "host":     os.environ.get("DB_HOST", "db"),
    "database": os.environ.get("POSTGRES_DB", "magang"),
    "user":     os.environ.get("POSTGRES_USER", "postgres"),
    "password": os.environ.get("POSTGRES_PASSWORD", "dika"),
    "port":     os.environ.get("DB_PORT", "5432"),
}

UPLOAD_DIR = "inspeksi_temuan"
os.makedirs(UPLOAD_DIR, exist_ok=True)

def secure_filename_custom(text: str) -> str:
    text = text.replace(" ", "_")
    return re.sub(r'(?u)[^a-zA-Z0-9_-]', '', text)

def check_internet_sync():
    try:
        response = requests.head("https://www.google.com", timeout=3.0)
        return response.status_code == 200
    except requests.RequestException:
        return False

api_router = APIRouter(prefix="/api")

class LoginRequest(BaseModel):
    nama_lengkap: str
    password: str


# ==========================================
# TAG: CHECK ONLINE
# ==========================================

@api_router.get("/is_active_and_is_online", status_code=status.HTTP_200_OK, tags=["Check Online"])
async def health_check():
    """System health check endpoint."""
    is_online = await run_in_threadpool(check_internet_sync)

    if not is_online:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "status": "api_not_active",
                "service": "api-service",
                "internet_connectivity": "offline",
                "method": "requests-library"
            }
        )

    return {
        "status": "api_active",
        "service": "api-service",
        "internet_connectivity": "online",
        "method": "requests-library"
    }


# ==========================================
# TAG: AUTHENTICATION
# ==========================================

@api_router.post("/login", status_code=status.HTTP_200_OK, tags=["Authentication"])
async def login(credentials: LoginRequest):
    """Login endpoint checking nama_lengkap and password."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        query = """
            SELECT user_id, nama_lengkap, email, role
            FROM users 
            WHERE nama_lengkap = %s AND password = %s
        """
        cursor.execute(query, (credentials.nama_lengkap, credentials.password))
        user = cursor.fetchone()
        cursor.close()
        
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect nama_lengkap or password"
            )
            
        return {
            "status": "success",
            "message": "Login successful",
            "user": {
                "user_id": user["user_id"],
                "nama_lengkap": user["nama_lengkap"],
                "email": user["email"],
                "role": user["role"]
            }
        }
    except psycopg2.Error as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database connection error: {str(e)}"
        )
    finally:
        if conn is not None:
            conn.close()


# ==========================================
# TAG: INSPEKSI
# ==========================================

@api_router.post("/add_inspeksi_temuan", status_code=status.HTTP_201_CREATED, tags=["Inspeksi_temuan"])
async def add_inspeksi_temuan(
    temuan_id: int = Form(...),
    inspeksi_id: int = Form(...),
    variabel_inspeksi: str = Form(...),
    catatan: str = Form(...),
    bukti_gambar: UploadFile = File(...)
):
    """Endpoint untuk memasukkan data temuan inspeksi dengan gambar."""
    conn = None
    try:
        _, file_extension = os.path.splitext(bukti_gambar.filename)
        safe_variabel = secure_filename_custom(variabel_inspeksi)
        new_filename = f"{temuan_id}_{inspeksi_id}_{safe_variabel}{file_extension}"
        file_location = f"{UPLOAD_DIR}/{new_filename}"
        
        with open(file_location, "wb+") as file_object:
            file_object.write(await bukti_gambar.read())
            
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Gagal memproses gambar: {str(e)}"
        )

    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        query = """
            INSERT INTO inspeksi_temuan (temuan_id, inspeksi_id, variabel_inspeksi, catatan, bukti_gambar)
            VALUES (%s, %s, %s, %s, %s)
        """
        cursor.execute(query, (temuan_id, inspeksi_id, variabel_inspeksi, catatan, file_location))
        
        conn.commit()
        cursor.close()
        
        return {
            "status": "success",
            "message": "Data inspeksi temuan berhasil ditambahkan",
            "data": {
                "temuan_id": temuan_id,
                "inspeksi_id": inspeksi_id,
                "bukti_gambar_path": file_location
            }
        }
    except psycopg2.Error as e:
        if os.path.exists(file_location):
            os.remove(file_location)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {str(e)}"
        )
    finally:
        if conn is not None:
            conn.close()

@api_router.get("/get_inspeksi_temuan", status_code=status.HTTP_200_OK, tags=["Inspeksi_temuan"])
async def get_inspeksi_temuan(temuan_id: int, inspeksi_id: int):
    """Mengambil 1 row dari tabel inspeksi_temuan."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        query = """
            SELECT temuan_id, inspeksi_id, variabel_inspeksi, catatan, bukti_gambar 
            FROM inspeksi_temuan 
            WHERE temuan_id = %s AND inspeksi_id = %s
            LIMIT 1
        """
        cursor.execute(query, (temuan_id, inspeksi_id))
        data = cursor.fetchone()
        cursor.close()
        
        if not data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Data dengan temuan_id '{temuan_id}' dan inspeksi_id '{inspeksi_id}' tidak ditemukan"
            )
            
        return {"status": "success", "data": data}
    except psycopg2.Error as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Database error: {str(e)}")
    finally:
        if conn is not None: conn.close()

@api_router.get("/get_inspeksi", status_code=status.HTTP_200_OK, tags=["Inspeksi"])
async def get_inspeksi(inspeksi_id: int, user_id: int):
    """Mengambil 1 row dari tabel inspeksi."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        query = """
            SELECT * FROM inspeksi 
            WHERE inspeksi_id = %s AND user_id = %s
            LIMIT 1
        """
        cursor.execute(query, (inspeksi_id, user_id))
        data = cursor.fetchone()
        cursor.close()
        
        if not data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Data inspeksi dengan inspeksi_id '{inspeksi_id}' dan user_id '{user_id}' tidak ditemukan"
            )
            
        return {"status": "success", "data": data}
    except psycopg2.Error as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Database error: {str(e)}")
    finally:
        if conn is not None: conn.close()

# ==========================================
# TAG: INSPEKSI
# ==========================================

@api_router.post("/add_inspeksi", status_code=status.HTTP_201_CREATED, tags=["Inspeksi"])
async def add_inspeksi(data: AddInspeksiRequest):
    """Endpoint untuk menambahkan data inspeksi baru."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        # 1. Cari inspeksi_id terbaru di database lalu + 1
        query_max_id = "SELECT COALESCE(MAX(inspeksi_id), 0) + 1 AS new_id FROM inspeksi"
        cursor.execute(query_max_id)
        result = cursor.fetchone()
        new_inspeksi_id = result["new_id"]
        
        # 2. Dapatkan tanggal dan jam saat ini secara otomatis
        now = datetime.now()
        tanggal_sekarang = now.strftime("%Y-%m-%d")
        jam_sekarang = now.strftime("%H:%M:%S")
        
        # 3. Insert data inspeksi baru ke database
        query_insert = """
            INSERT INTO inspeksi (inspeksi_id, user_id, lokasi_id, tanggal, jam, jenis_inspeksi, status_inspeksi)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        """
        cursor.execute(
            query_insert, 
            (
                new_inspeksi_id, 
                data.user_id, 
                data.lokasi_id, 
                tanggal_sekarang, 
                jam_sekarang, 
                data.jenis_inspeksi, 
                data.status_inspeksi
            )
        )
        
        conn.commit()
        cursor.close()
        
        return {
            "status": "success",
            "message": "Data inspeksi berhasil ditambahkan",
            "data": {
                "inspeksi_id": new_inspeksi_id,
                "user_id": data.user_id,
                "lokasi_id": data.lokasi_id,
                "tanggal": tanggal_sekarang,
                "jam": jam_sekarang,
                "jenis_inspeksi": data.jenis_inspeksi,
                "status_inspeksi": data.status_inspeksi
            }
        }
        
    except psycopg2.Error as e:
        if conn:
            conn.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {str(e)}"
        )
    finally:
        if conn is not None:
            conn.close()
# ==========================================
# TAG: LOKASI
# ==========================================
# Pastikan Anda sudah mengimport BaseModel di bagian atas file
# from pydantic import BaseModel

# 1. Buat Schema Request dengan Pydantic
class TambahLokasiRequest(BaseModel):
    lokasi_id: int
    nama_lokasi: str
    id_lokasi: int

# 2. Rute API POST
@api_router.post("/add_lokasi", status_code=status.HTTP_201_CREATED, tags=["Lokasi"])
async def add_lokasi(data: TambahLokasiRequest):
    """
    Endpoint untuk menambah data baru ke tabel lokasi.
    Menerima JSON body dengan lokasi_id, nama_lokasi, dan id_lokasi.
    """
    conn = None
    try:
        # Buka koneksi database
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Query untuk Insert Data
        query = """
            INSERT INTO lokasi (lokasi_id, nama_lokasi, id_lokasi)
            VALUES (%s, %s, %s)
        """
        # Eksekusi query dengan data dari request body
        cursor.execute(query, (data.lokasi_id, data.nama_lokasi, data.id_lokasi))
        
        # Wajib commit() agar data tersimpan di PostgreSQL
        conn.commit()
        cursor.close()
        
        # Kembalikan response sukses
        return {
            "status": "success",
            "message": "Data lokasi berhasil ditambahkan",
            "data": {
                "lokasi_id": data.lokasi_id,
                "nama_lokasi": data.nama_lokasi,
                "id_lokasi": data.id_lokasi
            }
        }

    except psycopg2.Error as e:
        # Tangani error jika terjadi masalah di database (misal: duplikat Primary Key)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {str(e)}"
        )
    finally:
        # Pastikan koneksi selalu ditutup
        if conn is not None:
            conn.close()

@api_router.get("/get_lokasi", status_code=status.HTTP_200_OK, tags=["Lokasi"])
async def get_lokasi(id_lokasi: int):
    """Mengambil 1 row dari tabel lokasi."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        query = "SELECT * FROM lokasi WHERE id_lokasi = %s LIMIT 1"
        cursor.execute(query, (id_lokasi,))
        data = cursor.fetchone()
        cursor.close()
        
        if not data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Data lokasi dengan id_lokasi '{id_lokasi}' tidak ditemukan"
            )
            
        return {"status": "success", "data": data}
    except psycopg2.Error as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Database error: {str(e)}")
    finally:
        if conn is not None: conn.close()


# ==========================================
# TAG: MAINTENANCE
# ==========================================
# Pastikan Anda sudah mengimport 'date' dari datetime
# from datetime import date
# from pydantic import BaseModel

# 1. Buat Schema Request dengan Pydantic
class TambahMaintenanceRequest(BaseModel):
    maintenance_id: int
    inspeksi_id: int
    user_id: int
    tanggal_perbaikan: date
    tindakan_perbaikan: str
    status_maintenance: str

# 2. Rute API POST
@api_router.post("/add_maintenance", status_code=status.HTTP_201_CREATED, tags=["Maintenance"])
async def add_maintenance(data: TambahMaintenanceRequest):
    """
    Endpoint untuk menambah data baru ke tabel maintenance.
    Menerima JSON body dengan tipe data integer, date, dan string.
    """
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Query untuk Insert Data sesuai kolom di gambar
        query = """
            INSERT INTO maintenance (
                maintenance_id, inspeksi_id, user_id, 
                tanggal_perbaikan, tindakan_perbaikan, status_maintenance
            )
            VALUES (%s, %s, %s, %s, %s, %s)
        """
        
        # Eksekusi query dengan data dari request body
        cursor.execute(query, (
            data.maintenance_id,
            data.inspeksi_id,
            data.user_id,
            data.tanggal_perbaikan,
            data.tindakan_perbaikan,
            data.status_maintenance
        ))
        
        # Commit transaksi agar tersimpan di PostgreSQL
        conn.commit()
        cursor.close()
        
        return {
            "status": "success",
            "message": "Data maintenance berhasil ditambahkan",
            "data": data.dict()
        }

    except psycopg2.Error as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {str(e)}"
        )
    finally:
        if conn is not None:
            conn.close()
            

@api_router.get("/get_maintain", status_code=status.HTTP_200_OK, tags=["Maintenance"])
async def get_maintain(inspeksi_id: int, maintenance_id: int):
    """Endpoint untuk mengambil 1 row dari tabel maintenance."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        query = """
            SELECT * FROM maintenance 
            WHERE inspeksi_id = %s AND maintenance_id = %s
            LIMIT 1
        """
        cursor.execute(query, (inspeksi_id, maintenance_id))
        data = cursor.fetchone()
        cursor.close()
        
        if not data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Data maintenance dengan inspeksi_id '{inspeksi_id}' dan maintenance_id '{maintenance_id}' tidak ditemukan"
            )
            
        return {"status": "success", "data": data}
    except psycopg2.Error as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Database error: {str(e)}")
    finally:
        if conn is not None: conn.close()


# ==========================================
# TAG: EMERGENCY LAMP
# ==========================================

# Pastikan BaseModel sudah di-import dari pydantic
# from pydantic import BaseModel

# 1. Buat Schema Request dengan Pydantic
class TambahEmergencyLampRequest(BaseModel):
    el_id: int
    inspeksi_id: int
    bersih_dari_kotoran: int
    kondisi_lampu_baik: int
    tidak_ada_penghalang: int
    terpasang_stabil: int
    indikator_charge_menyala: int
    otomatis_menyala_saat_test: int
    kedua_led_menyala: int
    arah_fokus_evakuasi: int

# 2. Rute API POST
@api_router.post("/add_detail_emergency_lamp", status_code=status.HTTP_201_CREATED, tags=["Emergency Lamp"])
async def add_detail_emergency_lamp(data: TambahEmergencyLampRequest):
    """
    Endpoint untuk menambah data baru ke tabel detail_emergency_lamp.
    Menerima JSON body dengan kolom indikator bernilai 0 atau 1.
    """
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Query untuk Insert Data
        query = """
            INSERT INTO detail_emergency_lamp (
                el_id, inspeksi_id, bersih_dari_kotoran, kondisi_lampu_baik, 
                tidak_ada_penghalang, terpasang_stabil, indikator_charge_menyala, 
                otomatis_menyala_saat_test, kedua_led_menyala, arah_fokus_evakuasi
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        
        # Eksekusi query dengan memetakan data dari request body
        cursor.execute(query, (
            data.el_id, 
            data.inspeksi_id, 
            data.bersih_dari_kotoran, 
            data.kondisi_lampu_baik, 
            data.tidak_ada_penghalang, 
            data.terpasang_stabil, 
            data.indikator_charge_menyala, 
            data.otomatis_menyala_saat_test, 
            data.kedua_led_menyala, 
            data.arah_fokus_evakuasi
        ))
        
        # Simpan perubahan secara permanen
        conn.commit()
        cursor.close()
        
        return {
            "status": "success",
            "message": "Data detail emergency lamp berhasil ditambahkan",
            "data": data.dict()
        }

    except psycopg2.Error as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {str(e)}"
        )
    finally:
        if conn is not None:
            conn.close()

@api_router.get("/get_detail_emergency_lamp", status_code=status.HTTP_200_OK, tags=["Emergency Lamp"])
async def get_detail_emergency_lamp(el_id: int, inspeksi_id: int):
    """Endpoint untuk mengambil 1 row dari tabel detail_emergency_lamp."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        query = """
            SELECT * FROM detail_emergency_lamp 
            WHERE el_id = %s AND inspeksi_id = %s
            LIMIT 1
        """
        cursor.execute(query, (el_id, inspeksi_id))
        data = cursor.fetchone()
        cursor.close()
        
        if not data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Data detail emergency lamp dengan el_id '{el_id}' dan inspeksi_id '{inspeksi_id}' tidak ditemukan"
            )
            
        return {"status": "success", "data": data}
    except psycopg2.Error as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Database error: {str(e)}")
    finally:
        if conn is not None: conn.close()


# ==========================================
# TAG: SAFETY SHOWER
# ==========================================
# Pastikan BaseModel sudah di-import dari pydantic
# from pydantic import BaseModel

# 1. Buat Schema Request dengan Pydantic (Semua tipe data Integer)
class TambahSafetyShowerRequest(BaseModel):
    ss_id: int
    inspeksi_id: int
    mudah_diakses: int
    main_valve_open: int
    handle_shower_baik: int
    shower_menyala_otomatis: int
    air_shower_jernih: int
    handle_eyewash_baik: int
    eyewash_tertutup: int
    penutup_eyewash_otomatis: int
    eyewash_menyala_otomatis: int
    air_eyewash_jernih: int
    saluran_pembuangan_lancar: int

# 2. Rute API POST
@api_router.post("/add_detail_safety_shower", status_code=status.HTTP_201_CREATED, tags=["Safety Shower"])
async def add_detail_safety_shower(data: TambahSafetyShowerRequest):
    """
    Endpoint untuk menambah data baru ke tabel detail_safety_shower.
    Menerima JSON body dengan semua kolom bernilai integer.
    """
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Query untuk Insert Data sesuai kolom di gambar
        query = """
            INSERT INTO detail_safety_shower (
                ss_id, inspeksi_id, mudah_diakses, main_valve_open, 
                handle_shower_baik, shower_menyala_otomatis, air_shower_jernih, 
                handle_eyewash_baik, eyewash_tertutup, penutup_eyewash_otomatis, 
                eyewash_menyala_otomatis, air_eyewash_jernih, saluran_pembuangan_lancar
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        
        # Eksekusi query dengan data dari request body
        cursor.execute(query, (
            data.ss_id,
            data.inspeksi_id,
            data.mudah_diakses,
            data.main_valve_open,
            data.handle_shower_baik,
            data.shower_menyala_otomatis,
            data.air_shower_jernih,
            data.handle_eyewash_baik,
            data.eyewash_tertutup,
            data.penutup_eyewash_otomatis,
            data.eyewash_menyala_otomatis,
            data.air_eyewash_jernih,
            data.saluran_pembuangan_lancar
        ))
        
        # Commit transaksi agar tersimpan di PostgreSQL
        conn.commit()
        cursor.close()
        
        return {
            "status": "success",
            "message": "Data detail safety shower berhasil ditambahkan",
            "data": data.dict()
        }

    except psycopg2.Error as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {str(e)}"
        )
    finally:
        if conn is not None:
            conn.close()
            
@api_router.get("/get_detail_safety_shower", status_code=status.HTTP_200_OK, tags=["Safety Shower"])
async def get_detail_safety_shower(ss_id: int, inspeksi_id: int):
    """Endpoint untuk mengambil 1 row dari tabel detail_safety_shower."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        query = """
            SELECT * FROM detail_safety_shower 
            WHERE ss_id = %s AND inspeksi_id = %s
            LIMIT 1
        """
        cursor.execute(query, (ss_id, inspeksi_id))
        data = cursor.fetchone()
        cursor.close()
        
        if not data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Data detail safety shower dengan ss_id '{ss_id}' dan inspeksi_id '{inspeksi_id}' tidak ditemukan"
            )
            
        return {"status": "success", "data": data}
    except psycopg2.Error as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Database error: {str(e)}")
    finally:
        if conn is not None: conn.close()


# ==========================================
# TAG: SPILL KIT
# ==========================================
# Pastikan Anda sudah mengimport BaseModel dari pydantic
# from pydantic import BaseModel

# 1. Buat Schema Request dengan Pydantic
class TambahSpillKitRequest(BaseModel):
    sk_id: int
    inspeksi_id: int
    box_kondisi_baik: bool
    hazmat_tersedia_baik: bool
    kacamata_tersedia_baik: bool
    sarung_tangan_tersedia_baik: bool
    masker_tersedia_baik: bool
    kantong_limbah_tersedia_baik: bool
    absorbent_pad_tersedia_baik: bool

# 2. Rute API POST
@api_router.post("/add_detail_spill_kit", status_code=status.HTTP_201_CREATED, tags=["Spill Kit"])
async def add_detail_spill_kit(data: TambahSpillKitRequest):
    """
    Endpoint untuk menambah data baru ke tabel detail_spill_kit.
    Menerima JSON body dengan kolom 1-2 sebagai integer dan 3-9 sebagai boolean.
    """
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        
        # Query untuk Insert Data
        query = """
            INSERT INTO detail_spill_kit (
                sk_id, inspeksi_id, box_kondisi_baik, hazmat_tersedia_baik, 
                kacamata_tersedia_baik, sarung_tangan_tersedia_baik, masker_tersedia_baik, 
                kantong_limbah_tersedia_baik, absorbent_pad_tersedia_baik
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        
        # Eksekusi query dengan data dari request body
        cursor.execute(query, (
            data.sk_id,
            data.inspeksi_id,
            data.box_kondisi_baik,
            data.hazmat_tersedia_baik,
            data.kacamata_tersedia_baik,
            data.sarung_tangan_tersedia_baik,
            data.masker_tersedia_baik,
            data.kantong_limbah_tersedia_baik,
            data.absorbent_pad_tersedia_baik
        ))
        
        # Commit transaksi agar tersimpan di PostgreSQL
        conn.commit()
        cursor.close()
        
        return {
            "status": "success",
            "message": "Data detail spill kit berhasil ditambahkan",
            # Menggunakan .model_dump() untuk Pydantic v2 (atau .dict() jika menggunakan versi lama)
            "data": data.dict() 
        }

    except psycopg2.Error as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {str(e)}"
        )
    finally:
        if conn is not None:
            conn.close()

@api_router.get("/get_detail_spill_kit", status_code=status.HTTP_200_OK, tags=["Spill Kit"])
async def get_detail_spill_kit(sk_id: int, inspeksi_id: int):
    """Endpoint untuk mengambil 1 row dari tabel detail_spill_kit."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        
        query = """
            SELECT * FROM detail_spill_kit 
            WHERE sk_id = %s AND inspeksi_id = %s
            LIMIT 1
        """
        cursor.execute(query, (sk_id, inspeksi_id))
        data = cursor.fetchone()
        cursor.close()
        
        if not data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Data detail spill kit dengan sk_id '{sk_id}' dan inspeksi_id '{inspeksi_id}' tidak ditemukan"
            )
            
        return {"status": "success", "data": data}
    except psycopg2.Error as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Database error: {str(e)}")
    finally:
        if conn is not None: conn.close()


# ==========================================
# TAG: USERS (MASTER ONLY)
# ==========================================

class AddUserRequest(BaseModel):
    nama_lengkap: str
    email: str
    password: str
    role: str = "inspector"

class UpdateUserRequest(BaseModel):
    user_id: int
    nama_lengkap: str
    email: str
    password: str
    role: str

@api_router.get("/get_all_users", status_code=status.HTTP_200_OK, tags=["Users"])
async def get_all_users():
    """Mengambil semua data user (khusus role master)."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        query = """
            SELECT user_id, nama_lengkap, email, role
            FROM users
            ORDER BY user_id ASC
        """
        cursor.execute(query)
        data = cursor.fetchall()
        cursor.close()
        return {"status": "success", "data": data}
    except psycopg2.Error as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Database error: {str(e)}")
    finally:
        if conn is not None: conn.close()

@api_router.post("/add_user", status_code=status.HTTP_201_CREATED, tags=["Users"])
async def add_user(data: AddUserRequest):
    """Menambah user baru (khusus role master)."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        # Generate user_id baru
        cursor.execute("SELECT COALESCE(MAX(user_id), 0) + 1 AS new_id FROM users")
        result = cursor.fetchone()
        new_user_id = result["new_id"]
        query = """
            INSERT INTO users (user_id, nama_lengkap, email, password, role)
            VALUES (%s, %s, %s, %s, %s)
        """
        cursor.execute(query, (new_user_id, data.nama_lengkap, data.email, data.password, data.role))
        conn.commit()
        cursor.close()
        return {
            "status": "success",
            "message": "User berhasil ditambahkan",
            "data": {
                "user_id": new_user_id,
                "nama_lengkap": data.nama_lengkap,
                "email": data.email,
                "role": data.role
            }
        }
    except psycopg2.Error as e:
        if conn: conn.rollback()
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Database error: {str(e)}")
    finally:
        if conn is not None: conn.close()

@api_router.put("/update_user", status_code=status.HTTP_200_OK, tags=["Users"])
async def update_user(data: UpdateUserRequest):
    """Mengupdate data user berdasarkan user_id (khusus role master)."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        # Jika password kosong, jangan update password
        if data.password.strip():
            query = """
                UPDATE users
                SET nama_lengkap = %s, email = %s, password = %s, role = %s::user_role
                WHERE user_id = %s
            """
            cursor.execute(query, (data.nama_lengkap, data.email, data.password, data.role, data.user_id))
        else:
            query = """
                UPDATE users
                SET nama_lengkap = %s, email = %s, role = %s::user_role
                WHERE user_id = %s
            """
            cursor.execute(query, (data.nama_lengkap, data.email, data.role, data.user_id))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"User dengan user_id '{data.user_id}' tidak ditemukan")
        conn.commit()
        cursor.close()
        return {"status": "success", "message": "Data user berhasil diupdate"}
    except psycopg2.Error as e:
        if conn: conn.rollback()
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Database error: {str(e)}")
    finally:
        if conn is not None: conn.close()

@api_router.delete("/delete_user/{user_id}", status_code=status.HTTP_200_OK, tags=["Users"])
async def delete_user(user_id: int):
    """Menghapus user berdasarkan user_id (khusus role master)."""
    conn = None
    try:
        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()
        cursor.execute("DELETE FROM users WHERE user_id = %s", (user_id,))
        if cursor.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"User dengan user_id '{user_id}' tidak ditemukan")
        conn.commit()
        cursor.close()
        return {"status": "success", "message": f"User dengan user_id '{user_id}' berhasil dihapus"}
    except psycopg2.Error as e:
        if conn: conn.rollback()
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Database error: {str(e)}")
    finally:
        if conn is not None: conn.close()


# ==========================================
# APP EXECUTION
# ==========================================

app.include_router(api_router)

if __name__ == "__main__":
    uvicorn.run("api:app", host="0.0.0.0", port=9120, reload=True)