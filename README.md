# Deao Studios Social Media Audit System

Automated social media auditing and AI-powered content planning for Deao Studios.

## Stack

- **Backend:** Node.js + NestJS, BullMQ + Redis, PostgreSQL
- **Frontend:** Next.js + React + Tailwind CSS
- **AI:** Claude (primary), GPT & Gemini (validation), OCR preprocessing
- **Outputs:** PDF, Excel, DOCX; HTML email notifications

## Quick Start

1. **Start infrastructure:**
   ```bash
   npm run docker:up
   ```

2. **Configure environment:**
   ```bash
   cp .env.example backend/.env
   # Edit backend/.env with your DB, Redis, JWT, and optional AI/email keys
   ```

3. **Backend (migrate & run):**
   ```bash
   cd backend && npm install && npx prisma migrate dev && npm run start:dev
   ```

4. **Frontend:**
   ```bash
   cd frontend && npm install && npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000). Default admin: `admin@deaostudios.com` / `Admin123!` (run seed once).

## Project Structure

```
socialaudit/
├── backend/          # NestJS API, queue workers, AI, report generation
├── frontend/         # Next.js app (dashboard, audits, reports, admin)
├── docker-compose.yml
└── README.md
```

## API Overview

| Method | Endpoint | Purpose |
|--------|----------|---------|
| POST | /api/auth/login | JWT login |
| POST | /api/users | Admin: manage users |
| GET/POST | /api/audits | List / create audits |
| GET | /api/audits/:id | Audit + metrics + screenshots + reports |
| POST | /api/audits/:id/generate | Trigger AI report generation |
| GET | /api/reports/:id/download | Download report (PDF/Excel/DOCX) |
| POST | /api/upload/screenshot | Upload screenshots |
| GET | /api/metrics/:auditId | Fetch metrics |
| POST/GET | /api/comments | Add / list comments by audit |

## Roles

- **Admin:** Full access, user management, AI config, all audits.
- **Team:** Create audits, upload metrics/screenshots, view reports, comment, get notifications.

## Production: audit.deaostudios.cloud

To deploy on **audit.deaostudios.cloud**:

1. Set backend env: `FRONTEND_URL=https://audit.deaostudios.cloud`, `API_URL=https://audit.deaostudios.cloud`, strong `JWT_SECRET`, and DB/Redis URLs.
2. Build frontend with `NEXT_PUBLIC_API_URL=https://audit.deaostudios.cloud`.
3. Use the Nginx and PM2 configs in `deploy/` and follow **docs/DEPLOYMENT.md** for SSL, process management, and checklist.

## License

Proprietary – Deao Studios.
