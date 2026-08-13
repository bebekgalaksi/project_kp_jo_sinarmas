FROM python:3.12-slim

WORKDIR /app

# Install dependencies sistem yang dibutuhkan asyncpg
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Salin seluruh kode backend
COPY . .

EXPOSE 9210

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "9210"]
