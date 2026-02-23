# Deploying to audit.deaostudios.cloud

This guide covers deploying the Deao Studios Social Audit system to **audit.deaostudios.cloud**.

## Architecture

- **Frontend (Next.js)** → `https://audit.deaostudios.cloud`
- **Backend (NestJS API)** → `https://audit.deaostudios.cloud/api` (same host, reverse proxy)  
  _Alternatively_ you can use a subdomain: `https://api.audit.deaostudios.cloud` (see Nginx configs below).

## 1. Server requirements

- Node.js 18+
- PostgreSQL 14+
- Redis 6+
- Nginx (or Caddy) for reverse proxy and SSL
- Domain DNS: `audit.deaostudios.cloud` (and optionally `api.audit.deaostudios.cloud`) pointing to your server IP


### 1.3 Update system and install basics

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git build-essential




## Part 2: Install Node.js, PostgreSQL, Redis

### 2.1 Node.js 18+

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # should show v18+ or v20+
npm -v




### 2.2 PostgreSQL

```bash
sudo apt install -y postgresql postgresql-contrib
sudo systemctl enable postgresql
sudo systemctl start postgresql





Create database and user:

```bash
sudo -u postgres psql -c "CREATE USER deao_manager WITH PASSWORD 'PASSWORD_STRONG';"
sudo -u postgres psql -c "CREATE DATABASE deao_manager OWNER deao_manager;"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE deao_manager TO deao_manager;"
```

Replace `CHOOSE_A_STRONG_PASSWORD` with a real password (you’ll put it in `.env` next).

### 2.3 Redis

```bash
sudo apt install -y redis-server
sudo systemctl enable redis-server
sudo systemctl start redis-server
redis-cli ping   # should reply PONG
```



**Option B – Upload from your Mac**

On your Mac (in the project folder):

```bash
cd /Users/macbook/Documents/socialaudit
tar --exclude='node_modules' --exclude='.git' -czvf deao-app.tar.gz .
scp deao-app.tar.gz ssh root@76.13.55.60:/tmp/
```

On the VPS:

```bash
mkdir -p /opt/socialaudit
cd /opt/socialaudit
tar -xzvf /tmp/socialaudit.tar.gz
rm /tmp/socialaudit.gz
```


Generate a secure `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

20b0a193a7a48d194e0fbe682b263c0e42a92a20040f968e102ddfb03089d48b

### 3.2 Create environment file

```bash
cd /opt/socialaudit   # or wherever you extracted
cp .env.example .env
nano .env


## 2. Environment variables

### Backend (`backend/.env` on server)

```env
NODE_ENV=production
API_PORT=3001
FRONTEND_URL=https://audit.deaostudios.cloud
API_URL=https://audit.deaostudios.cloud

DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/social_audit
REDIS_HOST=localhost
REDIS_PORT=6379

JWT_SECRET=<generate-a-strong-random-secret>

# Optional: AI and email
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
GOOGLE_AI_API_KEY=
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=Deao Audit <noreply@deaostudios.com>

STORAGE_TYPE=local
UPLOAD_PATH=/var/app/socialaudit/uploads
```

- Use a **strong random value** for `JWT_SECRET` (e.g. `openssl rand -base64 32`).
- `FRONTEND_URL` and `API_URL` must match your live URLs so CORS and email links work.

### Frontend (build-time, e.g. in CI or on server)

```env
NEXT_PUBLIC_API_URL=https://audit.deaostudios.cloud
```

- If the API is served under the same domain at `/api`, set `NEXT_PUBLIC_API_URL=https://audit.deaostudios.cloud` so the app calls `https://audit.deaostudios.cloud/api/...`.

## 3. Build and run

### Backend

```bash
cd backend
npm ci --production=false
npx prisma generate
npx prisma migrate deploy
npx prisma db seed   # optional: seed admin user
npm run build
# Run with PM2 (see deploy/ecosystem.config.js): pm2 start ecosystem.config.js --only backend
# Or: node dist/main
```

### Frontend

```bash
cd frontend
npm ci
# Set NEXT_PUBLIC_API_URL=https://audit.deaostudios.cloud for build
npm run build
# Run with PM2: pm2 start ecosystem.config.js --only frontend
# Or: npm run start (port 3000)
```

## 4. Reverse proxy and SSL (Nginx)

Two options:

- **Option A** – Single domain: frontend at `https://audit.deaostudios.cloud`, API at `https://audit.deaostudios.cloud/api`.
- **Option B** – Subdomain: frontend at `https://audit.deaostudios.cloud`, API at `https://api.audit.deaostudios.cloud`.

Example configs are in `deploy/nginx-*.conf`. Install SSL with Certbot:

```bash
sudo certbot --nginx -d audit.deaostudios.cloud
# If using API subdomain:
sudo certbot --nginx -d audit.deaostudios.cloud -d api.audit.deaostudios.cloud
```

## 5. Process management (PM2)

From the project root:

```bash
cp deploy/ecosystem.config.js ./
# Edit paths / ports if needed
pm2 start ecosystem.config.js
pm2 save && pm2 startup
```

## 6. Post-deploy checklist

- [ ] DNS: `audit.deaostudios.cloud` (and `api.audit.deaostudios.cloud` if used) → server IP
- [ ] SSL in place (HTTPS)
- [ ] Backend `.env`: `FRONTEND_URL`, `API_URL`, `JWT_SECRET`, `DATABASE_URL`, `REDIS_*`
- [ ] Frontend built with `NEXT_PUBLIC_API_URL=https://audit.deaostudios.cloud`
- [ ] CORS: backend allows origin `https://audit.deaostudios.cloud`
- [ ] Upload directory exists and is writable: `UPLOAD_PATH`
- [ ] Seed admin user if needed: `cd backend && npx prisma db seed`

## 7. Security notes

- Keep `JWT_SECRET` and DB credentials secret; never commit `.env`.
- Use firewall (e.g. ufw): allow 80, 443, SSH; block direct access to 3000/3001 from the internet if using Nginx.
- Prefer read-only DB user for the app where possible; use migrations from a secure environment.
