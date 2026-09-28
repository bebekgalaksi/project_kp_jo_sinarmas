# NOTE: NOT USED IN PRODUCTION.
# Production deployment is Windows + Apache (see deploy/apache-fittowork.conf).
# This Dockerfile only serves the optional Docker Compose setup.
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
# Stage 2: Serve with Nginx
# ─────────────────────────────────────────────
FROM nginx:1.27-alpine

RUN rm /etc/nginx/conf.d/default.conf

COPY nginx.conf /etc/nginx/conf.d/app.conf
COPY --from=builder /app/dist /usr/share/nginx/html

RUN mkdir -p /usr/share/nginx/html/ehfs && ln -s /usr/share/nginx/html /usr/share/nginx/html/ehfs/fittowork
RUN mkdir -p /etc/nginx/ssl

EXPOSE 80 443

CMD ["nginx", "-g", "daemon off;"]
