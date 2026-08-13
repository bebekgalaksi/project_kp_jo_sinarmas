# 🚀 Deployment Guide
## `magang-inspeksi-endika.jogifergio.my.id`

Semua sudah dikonfigurasi — kamu tinggal jalankan **2 langkah** saja!

---

## Langkah 1 — Taruh file database di project

Salin `inspeksi_backup.dump` ke dalam folder project:

```
inspeksi_sinarmas/
  inspeksi_backup.dump    <-- taruh di sini
  docker-compose.yml
  Dockerfile.frontend
  ...
```

---

## Langkah 2 — Set Service URL Tunnel di Cloudflare Dashboard

Cloudflared berjalan di dalam Docker, jadi service URL harus menggunakan
nama container Docker (`frontend`), BUKAN `localhost`.

1. Buka: https://one.dash.cloudflare.com
2. Masuk ke: **Zero Trust** -> **Networks** -> **Tunnels**
3. Klik tunnel dengan nama **inspeksi-sinarmas** (atau lihat dengan ID `0f79a6bb-ccf2-4aee-821d-26b73ea3bc1f`)
4. Klik **Configure** -> tab **Public Hostnames**
5. Edit hostname `magang-inspeksi-endika.jogifergio.my.id`:
   - **Type:** HTTP
   - **URL:** `frontend:80`
6. Klik **Save**

> Kalau belum ada hostname di sana, klik **Add a public hostname** dan isi:
> - Subdomain: `magang-inspeksi-endika`
> - Domain: `jogifergio.my.id`
> - Type: HTTP
> - URL: `frontend:80`

---

## Langkah 3 — Jalankan semua dengan satu perintah

Buka **PowerShell** di folder project:

```powershell
cd C:\Users\jogifergio\Desktop\inspeksi_sinarmas
docker compose up --build -d
```

Docker akan:
1. Build React app dan Nginx image
2. Build FastAPI backend image
3. Pull PostgreSQL 17 dan cloudflared images
4. Restore database dari `inspeksi_backup.dump` otomatis
5. Jalankan Cloudflare tunnel

Cek status semua container:
```powershell
docker compose ps
```

Output yang diharapkan:
```
NAME                  STATUS
inspeksi_db           running (healthy)
inspeksi_backend      running
inspeksi_frontend     running
inspeksi_tunnel       running
```

---

## Langkah 4 — Buka website

Tunggu ~1-2 menit, lalu buka:

**https://magang-inspeksi-endika.jogifergio.my.id** 🎉

Test lokal juga bisa:
- Frontend: http://localhost:9200
- API: http://localhost:9200/api/

---

## Perintah Berguna

```powershell
# Lihat semua log
docker compose logs -f

# Lihat log per container
docker compose logs -f backend
docker compose logs -f cloudflared
docker compose logs -f db

# Restart semua
docker compose restart

# Stop semua
docker compose down

# Update setelah ada perubahan kode
docker compose up --build -d

# Reset database (HATI-HATI: data hilang!)
docker compose down -v
docker compose up --build -d
```

---

## Catatan Restore Database

Restore dari `inspeksi_backup.dump` hanya berjalan **sekali** saat
volume PostgreSQL masih kosong (pertama kali).

Kalau ingin restore ulang (misalnya ada dump terbaru):

```powershell
# 1. Stop dan hapus volume DB lama
docker compose down -v

# 2. Ganti file dump (opsional)
# copy file dump terbaru ke inspeksi_sinarmas/inspeksi_backup.dump

# 3. Jalankan ulang (restore otomatis)
docker compose up --build -d
```

---

## Troubleshooting

| Masalah | Solusi |
|---------|--------|
| Container `backend` crash | `docker compose logs backend` — tunggu `db` healthy |
| `502 Bad Gateway` | `docker compose logs backend` — cek error FastAPI |
| Tunnel tidak connect | `docker compose logs cloudflared` — cek token masih valid |
| DNS belum resolve | Tunggu 1-5 menit setelah setting Public Hostname di dashboard |
| Database tidak ter-restore | Cek `docker compose logs db` — pastikan `inspeksi_backup.dump` ada di root project |
| Website terbuka tapi blank | `docker compose logs frontend` — cek Nginx |

---

## Arsitektur

```
Browser (Internet)
    | HTTPS (SSL by Cloudflare)
Cloudflare Edge
    | Cloudflare Tunnel (terenkripsi)
inspeksi_tunnel (cloudflared container)
    | http://frontend:80 (Docker internal network)
inspeksi_frontend (Nginx container)
    |-- GET /          -> React SPA (static files)
    |-- GET /api/*     -> inspeksi_backend:8000 (FastAPI)
    |-- GET /static/*  -> inspeksi_backend:8000
    |-- GET /uploads/* -> inspeksi_backend:8000

inspeksi_backend (FastAPI container)
    |-- PostgreSQL 17 (inspeksi_db:5432)
    |-- Volume: inspeksi_uploads/ (foto bukti)

inspeksi_db (PostgreSQL 17 container)
    |-- Volume: postgres_data/ (data)
    |-- Restore: inspeksi_backup.dump (auto, first startup)
```
