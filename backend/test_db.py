import asyncio
from app.database.session import AsyncSessionLocal
from sqlalchemy import text

async def test_db():
    async with AsyncSessionLocal() as session:
        # Check users
        result = await session.execute(text("SELECT user_id, nama_lengkap, email FROM users;"))
        users = result.fetchall()
        print(f"Users found: {len(users)}")
        for u in users:
            print(f"  - {u.nama_lengkap} ({u.email})")
            
        # Check roles
        result = await session.execute(text("SELECT role_name, module FROM roles;"))
        roles = result.fetchall()
        print(f"Roles found: {len(roles)}")
        
        # Check ftw asal
        result = await session.execute(text("SELECT nama_asal FROM ftw_asal;"))
        asal = result.fetchall()
        print(f"FTW Asal found: {len(asal)}")
        
        # Check ins_lokasi
        result = await session.execute(text("SELECT nama_lokasi FROM ins_lokasi;"))
        lokasi = result.fetchall()
        print(f"Inspeksi Lokasi found: {len(lokasi)}")

if __name__ == "__main__":
    asyncio.run(test_db())
