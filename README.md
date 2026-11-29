# MediCore — Hospital, Appointment & Patient Care Management

A monorepo starter for the MediCore Project 03 assessment. Uses synthetic data only.

## Stack
- Next.js 15 / React / TypeScript / Tailwind
- Express / TypeScript / Prisma
- PostgreSQL 16 / Redis 7
- FastAPI / Pydantic / pytest
- Vitest, GitHub Actions, Docker Compose

## Prerequisites
Node.js 22+, npm, Python 3.11+, Docker Desktop with Compose, Git.

## Fast local setup (Windows PowerShell)
```powershell
# 1) Copy environment template
Copy-Item .env.example .env
# 2) Start Postgres and Redis
 docker compose up -d
# 3) Install all JS dependencies from repository root
npm install
# 4) Generate Prisma client and create database schema
npm run db:generate
npx prisma migrate dev --schema backend/prisma/schema.prisma --name init
# 5) Seed demo accounts and synthetic example records
npm run db:seed
# 6) Start API (terminal 1)
npm run dev:api
# 7) Start frontend (terminal 2)
npm run dev:web
```

Frontend: http://localhost:3000  
API health: http://localhost:4000/health  
Analytics: http://localhost:8000/health (start separately below)

## FastAPI service
```powershell
cd analytics
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Interactive API docs: http://localhost:8000/docs

## Demo accounts
All demo accounts use `MediCoreDemo#2026` (local demo only):
- admin@medicore.local — HOSPITAL_ADMIN
- reception@medicore.local — RECEPTIONIST
- doctor@medicore.local — DOCTOR
- lab@medicore.local — LAB_TECH
- billing@medicore.local — BILLING_ADMIN

Patient demo data is synthetic. Demo users are created by the seed script.

## Tests
```powershell
npm run test -w backend
cd analytics
pytest -q
```

## Useful API routes
- `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- `GET|POST /api/v1/patients`, `GET /api/v1/patients/:id`
- `GET|POST /api/v1/appointments`, `PATCH /api/v1/appointments/:id/cancel`
- `GET|POST /api/v1/clinical/encounters`
- `POST /api/v1/clinical/encounters/:id/diagnoses`
- `POST /api/v1/clinical/encounters/:id/prescriptions`
- `GET|POST /api/v1/clinical/labs`, `PATCH /api/v1/clinical/labs/:id/result`
- `GET|POST /api/v1/billing`, `PATCH /api/v1/billing/:id/pay`
- `GET /api/v1/admin/overview`, `GET /api/v1/admin/audit`

## Assessment traceability
- A01: role-aware dashboard navigation and server-side route authorization (initial roles implemented; frontend screens share a common shell).
- A02: patient, appointment, clinical, lab and billing API routes.
- A03: relational Prisma schema and migrations.
- A04: JWT, role checks, patient-record relationship check and audit records. Consent gates need expansion.
- A05–A06: synthetic operational processing and FastAPI reporting endpoints + tests.
- A07: appointment workflow and overlap check; database-level concurrency guarantee remains a hardening item.
- A08: FHIR/email/SMS sandbox integrations remain TODO.
- A09: Docker Compose for database and Redis; app service Dockerfiles remain TODO.
- A10–A11: GitHub CI workflow; branch protections/review rules must be enabled in repository settings.
- A12: initial validation tests; cross-patient and consent regression suite needs expansion.
- A13: FastAPI OpenAPI docs and route inventory; Express Swagger/Postman collection remains TODO.
- A14–A15: production deployment/backup proof and incident simulation/report remain TODO.

## Security / limitations
This is an educational starter, not a compliant production healthcare system. Do not use real patient data. Do not expose database ports on a production host. Change demo secrets, use a secret manager, deploy with HTTPS, add rate limiting and security headers/CSP, implement consent checks, verify FHIR webhooks and retries, and test concurrent booking conflicts at the database level before any production use.
