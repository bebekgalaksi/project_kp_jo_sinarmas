import asyncio
import httpx
from datetime import date

BASE_URL = "http://localhost:8000"

async def run_tests():
    async with httpx.AsyncClient(base_url=BASE_URL, timeout=10.0) as client:
        print("=" * 60)
        print("STARTING FULL API SUITE TEST")
        print("=" * 60)

        # 1. Health check
        r = await client.get("/health")
        print(f"[1] GET /health -> {r.status_code}")
        assert r.status_code == 200

        # 2. Login Superadmin
        r = await client.post("/api/auth/login", json={"nama_lengkap": "master", "password": "kucing"})
        print(f"[2] POST /api/auth/login (master) -> {r.status_code}")
        assert r.status_code == 200
        master_token = r.json()["access_token"]
        master_headers = {"Authorization": f"Bearer {master_token}"}

        # 3. GET /api/auth/me
        r = await client.get("/api/auth/me", headers=master_headers)
        print(f"[3] GET /api/auth/me -> {r.status_code}")
        assert r.status_code == 200

        # 4. Admin Users Management
        r = await client.get("/api/admin/users", headers=master_headers)
        print(f"[4.1] GET /api/admin/users -> {r.status_code} (Count: {len(r.json()['data'])})")
        assert r.status_code == 200

        # Create test user
        r = await client.post("/api/admin/users", headers=master_headers, json={
            "nama_lengkap": "Test User Automate",
            "email": "testuser_auto@example.com",
            "password": "testpassword123",
            "role": "Inspektor"
        })
        print(f"[4.2] POST /api/admin/users -> {r.status_code}")
        assert r.status_code == 201
        test_user_id = r.json()["user_id"]

        # Update test user
        r = await client.put(f"/api/admin/users/{test_user_id}", headers=master_headers, json={
            "nama_lengkap": "Test User Automate Updated",
            "email": "testuser_auto_updated@example.com",
            "role": "Inspektor"
        })
        print(f"[4.3] PUT /api/admin/users/{test_user_id} -> {r.status_code}")
        assert r.status_code == 200

        # Delete test user
        r = await client.delete(f"/api/admin/users/{test_user_id}", headers=master_headers)
        print(f"[4.4] DELETE /api/admin/users/{test_user_id} -> {r.status_code}")
        assert r.status_code == 200

        # 5. Fit to Work Lookups
        for lookup in ["asal", "karyawan", "vendor", "pekerjaan"]:
            r = await client.get(f"/api/fittowork/lookup/{lookup}", headers=master_headers)
            print(f"[5] GET /api/fittowork/lookup/{lookup} -> {r.status_code} (Count: {len(r.json())})")
            assert r.status_code == 200

        # 6. Fit to Work Pekerja
        # Login Medis
        r = await client.post("/api/auth/login", json={"nama_lengkap": "PPKK", "password": "111"})
        print(f"[6.0] POST /api/auth/login (PPKK) -> {r.status_code}")
        assert r.status_code == 200
        medis_token = r.json()["access_token"]
        medis_headers = {"Authorization": f"Bearer {medis_token}"}

        r = await client.post("/api/fittowork/pekerja", headers=medis_headers, json={
            "nama_pekerja": "Budi Pekerja Test",
            "umur": 30,
            "asal_id": 1,
            "karyawan_id": 1,
            "nama_pekerjaan": "Pekerjaan Ketinggian Test",
            "deskripsi_pekerjaan": "Memperbaiki lampu tangki",
            "area_kerja": "Area Marsho"
        })
        print(f"[6.1] POST /api/fittowork/pekerja -> {r.status_code}")
        assert r.status_code == 201
        pekerja_id = r.json()["pekerja_id"]

        r = await client.get("/api/fittowork/pekerja", headers=medis_headers)
        print(f"[6.2] GET /api/fittowork/pekerja -> {r.status_code} (Count: {len(r.json())})")
        assert r.status_code == 200

        r = await client.get(f"/api/fittowork/pekerja/{pekerja_id}", headers=medis_headers)
        print(f"[6.3] GET /api/fittowork/pekerja/{pekerja_id} -> {r.status_code}")
        assert r.status_code == 200

        r = await client.put(f"/api/fittowork/pekerja/{pekerja_id}", headers=medis_headers, json={
            "nama_pekerja": "Budi Pekerja Test Updated",
            "umur": 31
        })
        print(f"[6.4] PUT /api/fittowork/pekerja/{pekerja_id} -> {r.status_code}")
        assert r.status_code == 200

        # 7. Fit to Work Kesehatan
        r = await client.post("/api/fittowork/kesehatan", headers=medis_headers, json={
            "pekerja_id": pekerja_id,
            "tekanan_darah": "120/80",
            "romberg_test": "Negatif",
            "suhu": 36.5,
            "nadi": 80,
            "spo2": 98,
            "status_kondisi": "Fit"
        })
        print(f"[7.1] POST /api/fittowork/kesehatan -> {r.status_code}")
        assert r.status_code == 201
        kesehatan_id = r.json()["kesehatan_id"]

        r = await client.get("/api/fittowork/kesehatan", headers=medis_headers)
        print(f"[7.2] GET /api/fittowork/kesehatan -> {r.status_code} (Count: {len(r.json())})")
        assert r.status_code == 200

        r = await client.get(f"/api/fittowork/kesehatan/{kesehatan_id}", headers=medis_headers)
        print(f"[7.3] GET /api/fittowork/kesehatan/{kesehatan_id} -> {r.status_code}")
        assert r.status_code == 200

        r = await client.put(f"/api/fittowork/kesehatan/{kesehatan_id}", headers=medis_headers, json={
            "tekanan_darah": "118/78",
            "status_kondisi": "Fit"
        })
        print(f"[7.4] PUT /api/fittowork/kesehatan/{kesehatan_id} -> {r.status_code}")
        assert r.status_code == 200

        # 8. Fit to Work Rekap
        r = await client.get("/api/fittowork/rekap", headers=medis_headers)
        print(f"[8.1] GET /api/fittowork/rekap -> {r.status_code} (Count: {len(r.json())})")
        assert r.status_code == 200

        r = await client.get("/api/fittowork/rekap/summary", headers=medis_headers)
        print(f"[8.2] GET /api/fittowork/rekap/summary -> {r.status_code} ({r.json()})")
        assert r.status_code == 200

        # Clean up pekerja
        r = await client.delete(f"/api/fittowork/kesehatan/{kesehatan_id}", headers=medis_headers)
        r = await client.delete(f"/api/fittowork/pekerja/{pekerja_id}", headers=medis_headers)
        print(f"[6.5] DELETE /api/fittowork/pekerja/{pekerja_id} -> {r.status_code}")
        assert r.status_code == 200 or r.status_code == 204

        # 9. Inspeksi Lokasi
        r = await client.get("/api/inspeksi/lokasi", headers=master_headers)
        print(f"[9.1] GET /api/inspeksi/lokasi -> {r.status_code} (Count: {len(r.json())})")
        assert r.status_code == 200

        # Create test lokasi
        r = await client.post("/api/inspeksi/lokasi", headers=master_headers, json={
            "nama_lokasi": "Test Lokasi Auto",
            "id_lokasi": "SBY_TEST_99"
        })
        print(f"[9.2] POST /api/inspeksi/lokasi -> {r.status_code}")
        assert r.status_code == 201
        lokasi_id = r.json()["lokasi_id"]

        r = await client.put(f"/api/inspeksi/lokasi/{lokasi_id}", headers=master_headers, json={
            "nama_lokasi": "Test Lokasi Auto Updated",
            "id_lokasi": "SBY_TEST_99"
        })
        print(f"[9.3] PUT /api/inspeksi/lokasi/{lokasi_id} -> {r.status_code}")
        assert r.status_code == 200

        # Delete test lokasi
        r = await client.delete(f"/api/inspeksi/lokasi/{lokasi_id}", headers=master_headers)
        print(f"[9.4] DELETE /api/inspeksi/lokasi/{lokasi_id} -> {r.status_code}")
        assert r.status_code == 200

        # 10. Inspeksi Checklist & Details
        r = await client.post("/api/inspeksi/inspeksi", headers=master_headers, json={
            "user_id": 1,
            "lokasi_id": 1,
            "tanggal": str(date.today()),
            "jam": "14:00",
            "jenis_inspeksi": "Emergency Lamp",
            "status_inspeksi": "Baik",
            "hasil": [{"item": "Bersih dari kotoran", "status": "Yes"}]
        })
        print(f"[10.1] POST /api/inspeksi/inspeksi -> {r.status_code}")
        assert r.status_code == 201
        inspeksi_id = r.json()["inspeksi_id"]

        r = await client.get(f"/api/inspeksi/inspeksi/{inspeksi_id}", headers=master_headers)
        print(f"[10.2] GET /api/inspeksi/inspeksi/{inspeksi_id} -> {r.status_code}")
        assert r.status_code == 200

        r = await client.put(f"/api/inspeksi/inspeksi/{inspeksi_id}/emergency-lamp", headers=master_headers, json={
            "bersih_dari_kotoran": True,
            "kondisi_lampu_baik": True
        })
        print(f"[10.3] PUT /api/inspeksi/inspeksi/{inspeksi_id}/emergency-lamp -> {r.status_code}")
        assert r.status_code == 200

        r = await client.get("/api/inspeksi/inspeksi", headers=master_headers)
        print(f"[10.4] GET /api/inspeksi/inspeksi -> {r.status_code} (Count: {len(r.json()['data'])})")
        assert r.status_code == 200

        # 11. Maintenance
        r = await client.get("/api/inspeksi/maintenance", headers=master_headers)
        print(f"[11.1] GET /api/inspeksi/maintenance -> {r.status_code} (Count: {len(r.json()['data'])})")
        assert r.status_code == 200

        r = await client.post("/api/inspeksi/maintenance", headers=master_headers, json={
            "inspeksi_id": inspeksi_id,
            "user_id": 1,
            "status_maintenance": "Belum diperbaiki"
        })
        print(f"[11.2] POST /api/inspeksi/maintenance -> {r.status_code}")
        assert r.status_code == 201
        maint_id = r.json()["maintenance_id"]

        r = await client.patch(f"/api/inspeksi/maintenance/{maint_id}/status", headers=master_headers, json={
            "status_maintenance": "Sudah diperbaiki"
        })
        print(f"[11.3] PATCH /api/inspeksi/maintenance/{maint_id}/status -> {r.status_code}")
        assert r.status_code == 200

        r = await client.delete(f"/api/inspeksi/maintenance/{maint_id}", headers=master_headers)
        print(f"[11.4] DELETE /api/inspeksi/maintenance/{maint_id} -> {r.status_code}")
        assert r.status_code == 200

        print("=" * 60)
        print("ALL API ENDPOINTS VERIFIED & WORKING PERFECTLY!")
        print("=" * 60)

if __name__ == "__main__":
    asyncio.run(run_tests())
