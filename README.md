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

**AI summaries (optional).** Put an Anthropic key in `.env` as `ANTHROPIC_API_KEY=...` and restart (`docker compose up -d api`). Without a key, or if the call fails (for example, an account without credits), summaries come from a built-in template. `SUMMARY_MODEL` and `CLINIC_TZ` (default `America/Los_Angeles`: the clinic's calendar day is "today" for date validation and summary dates, since containers run in UTC) can be set the same way. `.env` is gitignored; never commit a key.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | `{"status": "ok"}` |
| GET | `/patients` | `q` (search), `status`, `archived` (`true` lists only archived patients), `sort` (`name`·`dob`·`last_visit`·`status`), `order` (`asc`·`desc`), `page`, `page_size` (≤ 100) |
| GET | `/patients/{id}` | 404 if missing |
| POST | `/patients` | 201 · 422 with per-field errors |
| PUT | `/patients/{id}` | full replace · 404 · 422 |
| DELETE | `/patients/{id}` | **archives** the patient (hidden from the list, chart and notes kept); 404 if missing or already archived |
| POST | `/patients/{id}/restore` | un-archives |
| GET | `/patients/{id}/notes` | newest first |
| POST | `/patients/{id}/notes` | `{body, taken_at?}`; `taken_at` defaults to now, can't be in the future; 409 if the chart is archived or deceased |
| GET | `/patients/{id}/summary` | chart facts (name, age, sex, blood type, status, allergies, conditions, last visit, note count) plus a `narrative`; `source` is `ai` or `template` |
| DELETE | `/patients/{id}/notes/{note_id}` | **archives** the note (kept for the record, hidden from the chart and search); 404 unless it's an active note of that patient; 409 if the chart is archived or deceased |

`GET /patients/{id}/notes?include_archived=true` also returns archived notes.

**Status** is the patient's standing with the practice: `active`, `inactive` or `deceased`. Archiving is separate: it hides a record from the list without changing its status.

**Search** (`q`): each word must match a patient field (name, date of birth or last visit as displayed, age, sex, status, phone with or without punctuation, email, address, blood type, allergies, conditions) or one of their active notes. When a patient matches only through a note, the row includes `note_match` so the UI can show why. An exact date (`03/14/1951`) matches date of birth.

Shortcuts are shown on the tabs and buttons they trigger, and the `?` in a chart opens the full list.

**Sorting:** click a column to sort it; click again to reverse. The list opens sorted by patient name A→Z, and this browser remembers your last choice.

**Patient pictures** are illustrations generated in the browser from each patient's id ([Notionists](https://heyzoish.gumroad.com/l/notionists) by Zoish, CC0, via [DiceBear](https://www.dicebear.com)), so no real person's face appears next to fictional records and nothing is fetched.

**Editing** happens in place: the chart's values sit in the same boxes whether you're reading or editing, so nothing moves when you click Edit, and New patient is the same layout, empty. Address is kept in parts (street, city, state, ZIP) because state and ZIP are validated, search matches city and ZIP, and insurance claims need them separate.

**Validation** (`PUT`/`POST /patients`, mirrored in the UI): first, last name and city use letters (any language) with spaces, hyphens, apostrophes or periods, so `O'Brien-St. John` and `José` pass and `R2D2` doesn't. Dates are `YYYY-MM-DD` only; date of birth can't be in the future or more than 130 years ago; last visit can't be in the future or before birth. Sex is required (female or male). Phone must be a 10-digit US number and is stored as `(541) 555-0142`. State must be a US state or territory code; ZIP is 5 or 9 digits. Records saved before these rules are returned as stored.

**Summary**: the facts come from the database. With `ANTHROPIC_API_KEY` set, Claude (`claude-haiku-5-5`, override with `SUMMARY_MODEL`) writes the narrative in three labeled parts (Snapshot, Recent course, Follow-up) in one attempt with a 10-second limit; any failure, timeout, or cut-off or incomplete reply falls back to the template, which writes the same three parts, and the response's `fallback_reason` says why, so the endpoint always answers. Structured identifiers (name, date of birth, contact details, address) are never sent. Note text, allergies and conditions are, with the patient's full name, email addresses and phone numbers masked first (a first or last name alone is masked only as capitalized in the chart, and never when it's a month or weekday, so clinical words survive); that masking is best effort, since free text can mention other identifying details. A narrative is reused until the chart changes, so reopening a chart doesn't call the API again. A real deployment would also need a BAA with the model provider before sending patient data.

Interactive docs: `/api/docs` (Swagger) and `/api/redoc` (read-only).

## Keyboard shortcuts

| Key | Action |
|---|---|
| `/` | Focus patient search |
| `Esc` | Clear search · close the patient chart (not while editing) |
| `O` | Overview tab (in a patient chart) |
| `N` | Notes tab, ready to write |
| `S` | Summary tab |
| `Ctrl/⌘ + Enter` | Save the note |
| `Tab` | Next field while editing a chart |
| `Enter` / `,` | Add an allergy or condition (a comma adds several) |
| `Esc` | Close the add-allergy/condition box without adding |
| `?` | Open in-app help (also the ? icon in the header) |

## Logging

Each API request is logged with method, route template (`/patients/{patient_id}`, not the record id), status and duration (also sent as a `Server-Timing` header). nginx doesn't log `/api` requests (the API does) and logs page loads like `/patients/{id}`. Neither records query strings or referrers (nginx error logging is limited to `crit`, since error lines include full URLs), because search terms can contain patient names or dates of birth.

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
    summary.py     /patients/{id}/summary: facts + Claude or template narrative
    search.py      search across displayed fields and notes
    middleware.py  request logging without query strings
  migrations/      Alembic: 0001 schema, 0002 seed (+ seed_v1.py data), 0003 adds sex, 0004 note archiving, 0005 patient archiving, 0006 statuses active/inactive/deceased, 0007 sex female/male
  tests/           pytest integration tests (real Postgres)
web/
  src/
    main.tsx       providers + routes
    api.ts         typed API client and query hooks
    theme.ts       Bethesda brand palette
    labels.ts      status, sex, state and blood type labels
    patientForm.tsx  patient form state and validation (mirrors the API)
    matching.ts    which search words to highlight; why a row matched
    components/    Chart (chart sections that edit in place), NotesPanel, SummaryPanel, HelpModal, SearchBox, Layout
    pages/         Dashboard, Patients (list), PatientDetail (chart modal), NewPatient, NotFound
  nginx.conf       serves the build, proxies /api to the API
docker-compose.yml
```
