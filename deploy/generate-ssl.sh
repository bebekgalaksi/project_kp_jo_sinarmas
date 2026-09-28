#!/usr/bin/env bash
# ==============================================================================
# Generate Self-Signed SSL Certificate for Local Development (HTTPS)
# ==============================================================================
set -e

SSL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../frontend/ssl" && pwd)"
mkdir -p "$SSL_DIR"

echo "Generating SSL certificate in: $SSL_DIR"

openssl req -x509 -nodes -days 825 -newkey rsa:2048 \
  -keyout "$SSL_DIR/key.pem" \
  -out "$SSL_DIR/cert.pem" \
  -subj "/C=ID/ST=DKI Jakarta/L=Jakarta/O=Sinarmas/OU=EHFS/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,DNS:*.localhost,IP:127.0.0.1,IP:::1,IP:10.148.83.10"

chmod 600 "$SSL_DIR/key.pem"
chmod 644 "$SSL_DIR/cert.pem"

echo "✓ Certificate created:"
echo "  - Certificate: $SSL_DIR/cert.pem"
echo "  - Private Key: $SSL_DIR/key.pem"
