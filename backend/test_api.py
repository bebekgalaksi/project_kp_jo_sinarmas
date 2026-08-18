import asyncio
import httpx
from datetime import date

async def test_api():
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        # Check health
        r = await client.get("/health")
        print("Health:", r.status_code, r.json())
        
        # Login
        r = await client.post("/api/auth/login", json={
            "nama_lengkap": "master",
            "password": "RESET_REQUIRED"
        })
        print("Login status:", r.status_code)
        if r.status_code != 200:
            print("Login error:", r.json())
            return
            
        token = r.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        print("Login successful, got token")
        
        # Check FTW lookup
        r = await client.get("/api/fittowork/lookup/asal", headers=headers)
        print("FTW Asal status:", r.status_code, "Count:", len(r.json()) if r.status_code == 200 else r.json())
        
        # Check Inspeksi lokasi - This tests the `get_all_lokasi` we fixed!
        r = await client.get("/api/inspeksi/lokasi", headers=headers)
        print("Inspeksi Lokasi status:", r.status_code, "Count:", len(r.json()) if r.status_code == 200 else r.json())
        
        # Let's create an inspeksi to test the other methods
        r = await client.post("/api/inspeksi/inspeksi", headers=headers, json={
            "user_id": 1,
            "lokasi_id": 1,
            "tanggal": str(date.today()),
            "jam": "10:00",
            "jenis_inspeksi": "Emergency Lamp",
            "status_inspeksi": "Baik",
            "hasil": [{"item": "Bersih dari kotoran", "status": "Yes"}]
        })
        print("Create Inspeksi status:", r.status_code)
        
        if r.status_code == 201:
            inspeksi_id = r.json()["inspeksi_id"]
            
            # This tests `get_detail` we fixed!
            r = await client.get(f"/api/inspeksi/inspeksi/{inspeksi_id}", headers=headers)
            print("Get Detail Inspeksi status:", r.status_code)
            if r.status_code == 200:
                print("  Detail status_inspeksi:", r.json().get("status_inspeksi"))
                
            # This tests `get_list_filter` we fixed!
            r = await client.get("/api/inspeksi/inspeksi", headers=headers)
            print("Get List Inspeksi status:", r.status_code, "Count:", len(r.json()["data"]) if r.status_code == 200 else r.json())
            
            # This tests `get_all_maintenance` we fixed!
            r = await client.get("/api/inspeksi/maintenance", headers=headers)
            print("Get List Maintenance status:", r.status_code, "Count:", len(r.json()["data"]) if r.status_code == 200 else r.json())

if __name__ == "__main__":
    asyncio.run(test_api())
