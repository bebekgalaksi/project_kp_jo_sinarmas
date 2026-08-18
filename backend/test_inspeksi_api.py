import asyncio
import httpx

async def test_inspeksi_api():
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        # Login to get token
        r = await client.post("/api/auth/login", json={
            "nama_lengkap": "master",
            "password": "RESET_REQUIRED"
        })
        if r.status_code != 200:
            print("Login failed:", r.json())
            return
        
        token = r.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        # Test Data Lokasi (GET)
        r = await client.get("/api/inspeksi/lokasi", headers=headers)
        print("GET Lokasi:", r.status_code, "Count:", len(r.json()) if r.status_code == 200 else r.json())
        
        # Test Maintenance (GET)
        r = await client.get("/api/inspeksi/maintenance", headers=headers)
        print("GET Maintenance:", r.status_code, "Count:", len(r.json()["data"]) if r.status_code == 200 else r.json())
        
        # Test Hasil Inspeksi (GET)
        r = await client.get("/api/inspeksi/inspeksi", headers=headers)
        print("GET Hasil Inspeksi:", r.status_code, "Count:", len(r.json()["data"]) if r.status_code == 200 else r.json())

if __name__ == "__main__":
    asyncio.run(test_inspeksi_api())