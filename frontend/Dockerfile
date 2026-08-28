# ─────────────────────────────────────────────
# Stage 1: Build React + Vite
# ─────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

RUN npm run build

# ─────────────────────────────────────────────
# Stage 2: Serve with Apache httpd
# ─────────────────────────────────────────────
FROM httpd:2.4-alpine

COPY httpd.conf /usr/local/apache2/conf/httpd.conf
COPY --from=builder /app/dist/ /usr/local/apache2/htdocs/

EXPOSE 80

# CMD inherited from base image: ["httpd-foreground"]
