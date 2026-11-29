MEDICORE QUICK START (WINDOWS POWERSHELL)

1. Extract this ZIP. Open the extracted medicore_bundle folder in VS Code.
2. Open Terminal > New Terminal (PowerShell).
3. Run:
   Copy-Item .env.example .env
   docker compose up -d
   npm install
   npm run db:generate
   npx prisma migrate dev --schema backend/prisma/schema.prisma --name init
   npm run db:seed
4. Terminal 1:
   npm run dev:api
5. Terminal 2:
   npm run dev:web
6. Browse http://localhost:3000 and sign in:
   admin@medicore.local
   MediCoreDemo#2026

FASTAPI (optional third terminal):
   cd analytics
   py -3.11 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000

Important: synthetic demo only. The README documents incomplete assessment areas and security hardening; do not represent this as production-ready healthcare software.
