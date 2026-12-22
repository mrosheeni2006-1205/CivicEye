# CivicEye API

This is the standalone FastAPI backend. It does not replace or modify the
existing React/Vite frontend or its Node API.

## Setup (Windows PowerShell)

From the repository root:

```powershell
cd backend
py -3.14 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Update `DATABASE_URL` in `.env` with the credentials for a PostgreSQL server
and a database named `civiceye`. For example:

```text
DATABASE_URL=postgresql+psycopg://postgres:your-password@localhost:5432/civiceye
```

The main Node API also reads `GEMINI_API_KEY` from `backend/.env` for its
administrator repair-photo verification endpoint. This key is never used by
frontend code.

Run the API from the `backend` directory:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The Vite development server listens on port 3000 and proxies `/api` requests
to the Node API on port 3001, which provides authentication and complaint
functionality. FastAPI remains available directly on port 8000 for its health
checks and Swagger documentation. FastAPI CORS also allows local Vite origins
for direct browser requests.

## Endpoints

- `GET http://127.0.0.1:8000/api/health` — application health.
- `GET http://127.0.0.1:8000/api/health/database` — runs `SELECT 1` against
  PostgreSQL and returns `503` if the database is unavailable.
- `http://127.0.0.1:8000/docs` — interactive Swagger UI.

Check PostgreSQL independently with:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
Invoke-RestMethod http://127.0.0.1:8000/api/health/database
```

## Migrations

Alembic is configured to read `DATABASE_URL` and `Base.metadata`. Once SQLAlchemy
models have been added, generate and apply a migration from this directory:

```powershell
python -m alembic revision --autogenerate -m "initial schema"
python -m alembic upgrade head
```
