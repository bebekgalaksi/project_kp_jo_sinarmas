# Sinarmas EHFS Portal (Fit to Work)

Web application for EHFS Fit to Work monitoring, consisting of a React (Vite) frontend, a PHP 8.5 REST API backend, and a Microsoft SQL Server database.

## Option 1: Run Locally with Docker Compose

This setup runs SQL Server 2022, the PHP 8.5 backend, and the Nginx frontend in containers on your machine.

### Prerequisites

- Docker and Docker Compose
- OpenSSL (used by `deploy/generate-ssl.sh`)
- On Apple Silicon / ARM machines, enable x86_64 emulation (Rosetta) in Docker Desktop because `mcr.microsoft.com/mssql/server:2022-latest` is a `linux/amd64` image

### 1. Clone the repository

```bash
git clone https://github.com/bebekgalaksi/sinarmas_ehfs_portal.git
cd sinarmas_ehfs_portal
```

### 2. Generate SSL certificates

Nginx listens on port 443 and redirects port 80 traffic to HTTPS, so certificate files must exist in `frontend/ssl/` before starting the containers.

```bash
./deploy/generate-ssl.sh
```

This creates `frontend/ssl/cert.pem` and `frontend/ssl/key.pem` (both gitignored).

### 3. Configure environment variables

Copy the root template and edit the secrets:

```bash
cp .env.example .env
```

Update at least these values in `.env`:

- `MSSQL_SA_PASSWORD`: SQL Server `sa` password (must be at least 8 characters with uppercase, lowercase, and a digit or symbol)
- `DB_PASSWORD`: application database user (`fittowork_user`) password
- `JWT_SECRET_KEY`: random hex string, for example from `openssl rand -hex 32`

Leave `DB_HOST=db` and `APP_BASE_PATH=/ehfs` unchanged for Docker Compose.

### 4. Build and start the containers

```bash
docker compose up -d --build
```

On the first start, `db` runs `deploy/init-db.sh` to create `fittowork_db` from `dump.sql` and provision `DB_USER` with database ownership. Subsequent restarts keep existing data in the `mssql_data` Docker volume.

### 5. Verify the deployment

Open `https://localhost/ehfs/` in a browser and accept the self-signed certificate warning, or check with `curl`:

```bash
curl -sk https://localhost/ehfs/api/health
```

Expected response: `{"status":"ok"}`.

Available local URLs:

- Frontend: `https://localhost/ehfs/` (HTTP on `http://localhost:8080` redirects to HTTPS)
- API health check: `https://localhost/ehfs/api/health`
- Swagger UI: `https://localhost/ehfs/docs`
- Direct backend port: `http://localhost:8000`

### Useful Docker commands

```bash
# Follow logs for all services
docker compose logs -f

# Stop containers without deleting database data
docker compose down

# Stop containers and wipe the database volume (re-runs dump.sql on next up)
docker compose down -v

# Optional: also start the Cloudflare tunnel container (requires CLOUDFLARED_TOKEN in .env)
docker compose --profile tunnel up -d
```

## Option 2: Production Deployment (Windows Server + Apache)

Production runs natively on Windows Server with Apache 2.4, PHP 8.5 (Thread-Safe x64), and SQL Server rather than Docker. Follow [DEPLOY.md](DEPLOY.md) for the full setup, Apache config ([deploy/apache-fittowork.conf](deploy/apache-fittowork.conf)), and PHP extensions ([deploy/php.ini.directives](deploy/php.ini.directives)).

## Repository Structure

- `frontend/`: React + Vite SPA, `Dockerfile`, and Docker `nginx.conf`
- `backend/`: PHP 8.5 API, Composer dependencies, `Dockerfile`, and `.env.example`
- `deploy/`: Docker DB init script (`init-db.sh`), local SSL generator (`generate-ssl.sh`), and Windows production configs
- `dump.sql`: SQL Server schema and initial seed data
- `docker-compose.yml`: local container stack definition
- `.env.example`: root environment template for Docker Compose
- `DEPLOY.md`: Windows + Apache production deployment guide
