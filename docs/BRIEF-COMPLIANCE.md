# Brief Compliance – Deao Studios Social Audit

This document maps the original brief to what is implemented.

## Done

| Brief item | Implementation |
|------------|----------------|
| **Content plan 7 / 14 / 30 / 90 days** | User selects plan length when triggering “Generate report”. Backend job and AI prompt use `contentPlanDays`; mock and parsers support all four. |
| **OCR for screenshots** | `OcrService` (Tesseract.js) runs in the report queue before AI. Extracted text is stored on `Screenshot.ocrText` and included in the AI prompt. |
| **Claude primary, GPT & Gemini** | `AiService`: Claude first, then OpenAI, then Gemini when keys are set. All three can be used in one run. |
| **Decision logic (best output)** | When multiple AI providers respond, results are scored by completeness (e.g. number of strengths, recommendations, content plan items). Highest score is used. |
| **POST /api/login** | Alias controller: `POST /api/login` and `POST /api/auth/login` both call the same login handler. |
| **Responses cached** | In-memory cache for `GET /api/audits` (30s) and `GET /api/audits/:id` (60s). Invalidated on create/update/delete and when report generation completes. |
| **Admin override AI outputs** | `PATCH /api/reports/:id` (Admin only) with `contentJson` to merge-override report content. Frontend: “Override report (Admin)” for strengths, weaknesses, recommendations, summary. |
| **Max users ~10** | `UsersService.create()` enforces `user.count >= 10` and returns a clear error. |
| **File validation** | Upload: allowed MIME types and extension allowlist. Comment in code for optional virus scan (e.g. ClamAV). |

## Already in place (from initial build)

- User roles (Admin / Team), JWT, RBAC  
- Audits, metrics, screenshots, reports, comments (APIs and DB)  
- BullMQ + Redis queue for async AI report generation  
- Report generation (PDF, Excel, DOCX) and email notification  
- Frontend: dashboard, new audit form, report viewer, comments, admin users  
- Charts (Chart.js), mobile-friendly layout  

## Optional / future (from brief)

- **Virus scan**: Placeholder comment; integrate ClamAV or similar if required.  
- **MongoDB**: Brief mentioned MongoDB for report JSON; PostgreSQL + JSONB is used and is sufficient.  
- **S3/Spaces**: Env and code support local storage; S3 can be added via a storage abstraction.
