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

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | `{"status": "ok"}` |
| GET | `/patients` | `q` (name search), `status`, `sort` (`name`·`dob`·`last_visit`·`status`), `order` (`asc`·`desc`), `page`, `page_size` (≤ 100) |
| GET | `/patients/{id}` | 404 if missing |
| POST | `/patients` | 201 · 422 with per-field errors |
| PUT | `/patients/{id}` | full replace · 404 · 422 |
| DELETE | `/patients/{id}` | 204 · 404 (also deletes the patient's notes) |
| GET | `/patients/{id}/notes` | newest first |
| POST | `/patients/{id}/notes` | `{body, taken_at?}`; `taken_at` defaults to now, can't be in the future |
| DELETE | `/patients/{id}/notes/{note_id}` | **archives** the note (kept for the record, hidden from the chart and search); 404 unless it's an active note of that patient |

`GET /patients/{id}/notes?include_archived=true` also returns archived notes.

**Search** (`q`): each word must match something shown in the patient's row (name, date of birth or last visit as displayed, age, status) or one of their notes. When a patient matches only through a note, the row includes `note_match` so the UI can show why. An exact date (`03/14/1951`) matches date of birth.

Interactive docs: `/api/docs` (Swagger) and `/api/redoc` (read-only).

## Keyboard shortcuts

| Key | Action |
|---|---|
| `/` | Focus patient search |
| `Esc` | Clear search · close the patient chart |
| `O` | Overview tab (in a patient chart) |
| `N` | Notes tab, ready to write |
| `Ctrl/⌘ + Enter` | Save the note |
| `?` | Open in-app help (also the ? icon in the header) |

## Logging

Each API request is logged with method, path, status and duration (also sent as a `Server-Timing` header). Neither the API nor nginx access logs record query strings or referrers (nginx error logging is limited to `crit`, since error lines include full URLs), because search terms can contain patient names or dates of birth.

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
    patients.py    /patients routes (list, read, create, update, delete)
    notes.py       /patients/{id}/notes routes
    search.py      search across displayed fields and notes
    middleware.py  request logging without query strings
  migrations/      Alembic: 0001 schema, 0002 seed (+ seed_v1.py data), 0003 adds sex, 0004 note archiving
  tests/           pytest integration tests (real Postgres)
web/
  src/
    main.tsx       providers + routes
    api.ts         typed API client and query hooks
    theme.ts       Bethesda brand palette
    status.ts      status labels and colors
    components/    app shell, header search, chart notes panel
    pages/         Dashboard, Patients (list), PatientDetail (chart modal), NotFound
  nginx.conf       serves the build, proxies /api to the API
docker-compose.yml
```
