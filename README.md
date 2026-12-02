# Bethesda EHR

A patient management dashboard for a small medical practice: find a patient fast, see their chart, keep notes, and get a readable summary.

**Stack:** React + TypeScript (Vite, Mantine, TanStack Query) · FastAPI · PostgreSQL (SQLAlchemy, Alembic) · Docker Compose

## Quick start

Requires Docker Desktop (or any Docker with Compose v2).

```bash
git clone <repo-url> bethesda-ehr && cd bethesda-ehr
docker compose up --build
```

| What | URL |
|---|---|
| App | http://localhost:8080 |
| API docs (Swagger) | http://localhost:8080/api/docs |
| Health check | http://localhost:8080/api/health |

The first start creates the schema and seeds 120 fictional patients. Data persists across restarts in the `pgdata` volume. To reset everything:

```bash
docker compose down -v && docker compose up --build
```

After a `docker compose restart`, the API takes about a second to come back. The app retries automatically.

Configuration is optional: every variable has a working default. To override, `cp .env.example .env` and edit.

## Running tests

```bash
docker compose run --rm api pytest
```

Tests run against a throwaway `bethesda_test` database that is created fresh on every run, so your app data is never touched.

## Local development (without rebuilding images)

```bash
docker compose up -d db api      # database + API on :8000
cd web && npm install && npm run dev   # Vite on :5173, proxies /api to :8000
```

Lint and format: `npm run lint`, `npm run format` (web) · `ruff check . && ruff format .` (api).

## Project layout

```
api/
  app/
    main.py        FastAPI app, health check, router wiring
    db.py          engine + per-request session
    models.py      SQLAlchemy tables (Patient, Note)
    schemas.py     Pydantic request/response contracts
    patients.py    /patients routes
    seed.py        deterministic fictional sample data
  migrations/      Alembic: 0001 schema, 0002 seed
  tests/           pytest integration tests (real Postgres)
web/
  src/
    main.tsx       providers + routes
    api.ts         typed API client and query hooks
    theme.ts       Bethesda brand palette
    components/    app shell
    pages/         Dashboard, Patients, NotFound
  nginx.conf       serves the build, proxies /api to the API
docker-compose.yml
```
