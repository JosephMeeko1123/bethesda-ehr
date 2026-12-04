# Bethesda EHR

A patient dashboard for a small medical practice: find a patient fast, read their chart at a glance, keep notes, and get a plain-English summary.

**Stack:** React 19 + TypeScript · FastAPI · PostgreSQL · Docker Compose

![The Bethesda dashboard: a clinic briefing, the latest notes across all charts, and active patients due for a visit](docs/screens/dashboard.png)

---

**On this page:**
[Run it](#-run-it-in-one-minute) ·
[Take the tour](#-take-the-five-minute-tour) ·
[How it fits together](#-how-it-fits-together) ·
[Requirements map](#-where-each-requirement-lives) ·
[Design decisions](#-design-decisions) ·
[API](#-api) ·
[Tests](#-tests-and-code-quality) ·
[Development](#-local-development) ·
[How it was built](#-how-it-was-built)

## 🚀 Run it in one minute

You need **Docker Desktop** (or any Docker with Compose v2).

```bash
git clone https://github.com/JosephMeeko1123/bethesda-ehr.git
cd bethesda-ehr
docker compose up --build
```

When the log settles, open these:

| What | Where |
|---|---|
| **The app** | http://localhost:8080 |
| API docs (Swagger) | http://localhost:8080/api/docs |
| Health check | http://localhost:8080/api/health → `{"status": "ok"}` |

The first start builds the schema and seeds **120 fictional patients** with notes, allergies and conditions. Your data survives restarts. To start over from a clean seed:

```bash
docker compose down -v && docker compose up --build
```

**No configuration is needed.** Every setting has a working default. To change one, `cp .env.example .env` and edit it.

### Optional: AI summaries

Add your Anthropic key to `.env`, then restart the API:

```bash
echo 'ANTHROPIC_API_KEY=your-key' >> .env
docker compose up -d api
```

Without a key, summaries come from a built-in template. `.env` is gitignored.

## 🧭 Take the five-minute tour

Each step names exactly what to click. Everything here works without an API key.

### 1. The dashboard is yours to arrange

The home page (`/`) opens on a **Clinic briefing**, the **Latest notes** across every chart, and **Due for a visit**: active patients not seen in 12 months, never-seen first.

Scroll down for the charts: most common **conditions** and **allergies**, **patients by age**, a **map of where patients live**, and **patients by status**. Click a condition or allergy row, a town on the map, or a status to open those patients. The age bars are for reading only.

![Dashboard charts: conditions, allergies, age bands, a map of towns, and status](docs/screens/dashboard-charts.png)

Click **Customize** (top right) to turn modules on or off by name, make each Small, Medium or Large, and reorder them. Every card's **⋯** menu also resizes or removes it. Your layout stays in this browser.

![The Customize dialog: a switch, icon, size and order control for each module](docs/screens/customize.png)

### 2. Search finds patients by anything

Press **`/`** and type `asthma inhaler`. Every word has to match something about the patient: name, date of birth, age, phone (with or without punctuation), address, allergies, conditions, or the text of a note. When the match came from a note, the row shows that line with the words highlighted.

![Searching 'asthma inhaler' shows each matching patient with the note line that matched](docs/screens/search.png)

Click a column header to sort, again to reverse. The tabs filter by status. The list loads 20 patients at a time; filtering, sorting and paging happen in Postgres, so the browser never loads the whole list.

### 3. A chart that reads like a chart

Click a patient. Allergies sit in red and conditions in blue at the top, where nobody can miss them. Press **Edit**: the same boxes become fields, so nothing on screen moves. Press **Cancel** to go back to reading (the other tabs wait while you edit).

![A patient chart with allergies, conditions and the overview fields](docs/screens/chart.png)

### 4. Notes

Press **`N`**. Type a note, then **Ctrl/⌘ + Enter** to save it. Notes are newest first, with their time. A note's **Archive** button removes it from the chart without losing it; **Show archived notes** brings it back into view.

![The notes tab with a composer and a timeline of notes](docs/screens/notes.png)

### 5. Summary

Click the **Summary** tab (or click outside the note box and press **`S`**). You get the facts (age, blood type, allergies, conditions, last visit) and a three-part narrative: **Snapshot**, **Recent course**, **Follow-up**. With a key, Claude writes it; without one, the template does. A badge always says which, and why.

![The summary tab: a three-part narrative under a badge naming who wrote it](docs/screens/summary.png)

### 6. New patient, with real validation

Click **New patient** and type `R2D2` as the first name, then **Add patient**. Each field says what's wrong, in place. The server checks again and has the final say (it can be stricter, for example on email addresses), so a bad request can't get past it.

![The new patient form showing field errors](docs/screens/validation.png)

### 7. Make the window narrow

Shrink the window or open it on a phone. The sidebar becomes a menu, the list folds into compact rows, and charts open full screen. On a desktop, the sidebar also folds to an icon rail and remembers that.

| Dashboard | Patient list |
|---|---|
| ![The dashboard on a phone](docs/screens/mobile-dashboard.png) | ![The patient list on a phone](docs/screens/mobile-list.png) |

Press **`?`** (outside a text box) for every shortcut.

## 🧩 How it fits together

```mermaid
flowchart LR
    B["Browser<br/>React + TypeScript<br/>Mantine · TanStack Query"]
    subgraph Docker Compose
      W["web<br/>nginx<br/>serves the build"]
      A["api<br/>FastAPI<br/>SQLAlchemy · Pydantic"]
      D[("db<br/>PostgreSQL 17")]
    end
    C["Claude API<br/>(optional)"]
    B -->|"/ and assets"| W
    B -->|"/api/*"| W
    W -->|proxy| A
    A -->|"SQL, Alembic migrations"| D
    A -.->|"chart summary: masked notes, allergies, conditions<br/>briefing: counts + reviewed terms<br/>10 s limit, template fallback"| C
```

- **One origin.** nginx serves the React build and proxies `/api` to FastAPI, so there's no CORS and only one port to open.
- **The database is the source of truth.** Search, filters, sorting and paging all run in SQL. The browser never holds more than one page of patients.
- **Server state lives in TanStack Query.** Every change invalidates the queries it affects (a new note refreshes that chart, its summary and the dashboard), so this browser stays current without refetching everything. Changes made in another browser show up on the next fetch; there are no live updates yet.
- **Startup order is enforced** by health checks: web waits for api, api waits for db. Migrations, including the seed, run before the API takes requests.

## ✅ Where each requirement lives

| Requirement | Where |
|---|---|
| React + TypeScript (Vite), FastAPI, PostgreSQL | `web/`, `api/` |
| Lint, format, strict TypeScript | oxlint + Prettier (`web`), Ruff (`api`), `tsconfig` strict |
| `GET /health` | `api/app/main.py` |
| Schema anyone can recreate, realistic seed | Alembic `api/migrations/` (0002 seeds 120 patients) |
| Patient CRUD, paginated list | `api/app/patients.py` |
| Responsive header, sidebar, main area | `web/src/components/Layout.tsx` |
| Patient list: name, age, last visit, status | `web/src/pages/Patients.tsx` |
| Search, filter, sorting, pagination, 100+ patients | SQL in `api/app/search.py` + `patients.py`; debounced, non-blocking search box |
| Validation with useful errors | `api/app/schemas.py` ↔ `web/src/patientForm.tsx` (browser checks first, server has the final say) |
| `/`, `/patients`, `/patients/:id`, 404 | `web/src/main.tsx` |
| Notes: add, list, delete | `api/app/notes.py`, `web/src/components/NotesPanel.tsx` |
| Summary with narrative, allergies, conditions | `api/app/summary.py`, `web/src/components/SummaryPanel.tsx` |
| Create and edit patients | `web/src/components/Chart.tsx`, `pages/NewPatient.tsx` |
| Dockerfiles, Compose, `.env.example` | `api/Dockerfile`, `web/Dockerfile`, `docker-compose.yml` |
| **Stretch:** filters and sorting as API parameters | `GET /patients?status=&sort=&order=` |
| **Stretch:** request logging middleware | `api/app/middleware.py` |
| **Stretch:** Alembic migrations | `api/migrations/` |
| **Stretch:** status visualized in a chart | Dashboard → Patients by status (plus five more charts) |
| **Stretch:** advanced search | Every displayed field plus note text, with the reason shown |
| **Stretch:** API tests | 60 pytest tests against a real Postgres |
| **Stretch:** code splitting, lazy loading | Patient pictures load on demand |

## 🧠 Design decisions

The choices a reviewer is most likely to ask about, and the reasoning behind each.

| Decision | Why | What it costs |
|---|---|---|
| **Delete archives** (patients and notes) | A medical record shouldn't vanish because of a misclick. `DELETE` sets `archived_at`; the Archived tab and **Restore** bring it back. | Real erasure would be a separate, audited admin action. |
| **Status and archive are separate** | *Active / Inactive / Deceased* is the patient's standing with the practice. *Archived* is "hide this record". A deceased patient's chart is kept and takes no new notes. | One more concept to explain; the `?` beside Status does. |
| **Search runs in Postgres, across everything shown** | Front-desk staff search by whatever they have: a phone number, a birthday, "the asthma patient". Doing it in SQL keeps the browser light at any size. | `ILIKE` scans; at tens of thousands of patients I'd add trigram indexes. |
| **Validation lives on both sides** | The browser gives instant feedback on the common mistakes; the server is the authority and can be stricter. Names accept any language (`José`, `O'Brien-St. John`) but not digits. | Two copies of the rules to keep in step. |
| **Edit in place** | Reading and editing a chart use the same boxes, so the eye doesn't have to find anything again. New patient is the same layout, empty. | A custom layout instead of a stock form. |
| **AI is optional, bounded and honest** | One attempt, 10-second limit, shape-checked reply. Any failure falls back to a template that writes the same three parts, and the badge says why. The endpoint always answers. | Template prose is plainer than Claude's. |
| **Two AI payloads, each as small as it can be** | A **chart summary** never sends structured identifiers (name, birth date, contact, address); it sends that patient's note text, allergies and conditions with the full name, emails and phone numbers masked first. The **clinic briefing** sends only counts, plus condition, allergy and town names from a reviewed list (`api/app/vocabulary.py`) when at least five patients share them, so no chart text goes in it. | Masking chart text is best effort (it can't catch every identifying detail); a real deployment also needs a BAA with the provider. |
| **No query strings in logs** | Search terms contain names and birthdays. The API logs route templates (`/patients/{patient_id}`); nginx logs neither queries nor referrers. | Less detail when debugging a specific search. |
| **The clinic's calendar day is "today"** | Containers run in UTC; an 11 PM visit in Oregon is still that day in Oregon. `CLINIC_TZ` sets it. | One more setting, with a default. |
| **The seed is a migration** | Alembic's version table makes it run exactly once, so deleting every patient doesn't re-seed them on restart. | Changing the seed means a new migration. |
| **Generated patient pictures** | Faces make a list scannable, but real photos next to fictional records would mislead. These are CC0 illustrations drawn in the browser from the patient's id. | Decorative only. |
| **Dashboard layout in `localStorage`** | Each person arranges their own view with no accounts or server state needed. | It doesn't follow you to another browser; with user accounts it would move to the server. |

## 🔌 API

Interactive docs at `/api/docs` (Swagger) and `/api/redoc`.

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | `{"status": "ok"}` |
| GET | `/patients` | `q` (search), `status`, `archived=true` (only archived), `sort` (`name` · `dob` · `last_visit` · `status`), `order` (`asc` · `desc`), `page`, `page_size` (≤ 100) |
| GET | `/patients/{id}` | 404 if missing |
| POST | `/patients` | 201 · 422 with per-field errors |
| PUT | `/patients/{id}` | full replace · 404 · 422 |
| DELETE | `/patients/{id}` | **archives** the patient (chart and notes kept); 404 if missing or already archived |
| POST | `/patients/{id}/restore` | un-archives |
| GET | `/patients/{id}/notes` | newest first; `include_archived=true` adds archived notes |
| POST | `/patients/{id}/notes` | `{body, taken_at?}`; `taken_at` defaults to now and can't be in the future; 409 if the chart is archived or the patient is deceased |
| DELETE | `/patients/{id}/notes/{note_id}` | **archives** the note; 404 unless it's an active note of that patient; 409 as above |
| GET | `/patients/{id}/summary` | facts plus a three-part `narrative`; `source` is `ai` or `template`, with a `fallback_reason` when the template wrote it |
| GET | `/dashboard` | status counts, latest notes, patients due for a visit, and a `profile` (ages, sex, blood types, top allergies and conditions, towns) |
| GET | `/dashboard/briefing` | a short clinic-wide summary written from counts and reviewed clinical terms only |

### Search, validation and summaries in detail

**Search** (`q`). Each word must match a patient field (name, date of birth or last visit as displayed, age, sex, status, phone with or without punctuation, email, address, blood type, allergies, conditions) or one of their active notes. When a patient matches only through a note, the row includes `note_match` so the UI can show why. An exact date such as `03/14/1951` matches date of birth.

**Validation** (`POST` / `PUT /patients`; the UI checks the same fields first).
- First name, last name and city: letters in any language, plus spaces, hyphens, apostrophes and periods.
- Dates are `YYYY-MM-DD`. Date of birth can't be in the future or more than 130 years ago. Last visit can't be in the future or before birth.
- Sex is required (female or male).
- Phone must be a 10-digit US number and is stored as `(541) 555-0142`.
- State must be a US state or territory code; ZIP is 5 or 9 digits.
- Records saved before these rules are returned as stored.

**Summaries.** The facts come straight from the database. With `ANTHROPIC_API_KEY` set, Claude (`claude-haiku-5-5`, override with `SUMMARY_MODEL`) writes the narrative in one attempt with a 10-second limit. A timeout, error, or cut-off or malformed reply falls back to the template, and `fallback_reason` (`no_key`, `unavailable` or `incomplete`) says why. Structured identifiers are never sent. Note text, allergies and conditions are, with the patient's full name, emails and phone numbers masked first; a lone first or last name is masked only as capitalized in the chart and never when it's a month or weekday, so clinical words survive. A narrative is reused until the chart changes, so reopening a chart doesn't call the API again.

**Status** is the patient's standing with the practice: `active`, `inactive` or `deceased`. Archiving is separate and hides a record without changing its status.


## ⌨️ Keyboard shortcuts

| Key | Action |
|---|---|
| `/` or `Ctrl/⌘ + K` | Focus patient search |
| `Esc` | Clear search · close the chart (not while editing) |
| `O` · `N` · `S` | Overview · Notes (ready to write) · Summary, in a chart |
| `Ctrl/⌘ + Enter` | Save the note |
| `Tab` | Next field while editing |
| `Enter` or `,` | Add an allergy or condition (a comma adds several) |
| `?` | Help |

## 🧪 Tests and code quality

```bash
docker compose run --rm api pytest
```

**60 tests** run against a real Postgres database, `bethesda_test`, created fresh on every run, so your app data is never touched. They cover CRUD, validation edge cases (impossible dates, the 130-year limit on the clinic's calendar day), search, archiving races, the dashboard numbers, and the AI path: masking, timeouts, cut-off replies and every fallback, using a fake Claude client.

Lint and format: `npm run lint` and `npm run format` in `web/`; `ruff check . && ruff format .` in `api/`.

## 🪵 Logging

Each API request is logged with method, route template (`/patients/{patient_id}`, not the record id), status and duration, which is also sent as a `Server-Timing` header. nginx leaves `/api` logging to the API and logs page loads by route. Neither records query strings or referrers, because search terms can hold names and birthdays.

## 🛠 Local development

The web app hot-reloads; the API runs from its image, so rebuild it after API changes:

```bash
docker compose up -d db api              # database + API on :8000 (after API edits: docker compose up -d --build api)
cd web && npm install && npm run dev     # Vite on :5173, proxies /api to :8000
```

| Variable | Default | Purpose |
|---|---|---|
| `POSTGRES_USER` / `_PASSWORD` / `_DB` | `bethesda` | Database credentials |
| `WEB_PORT` | `8080` | Where the app is served |
| `ANTHROPIC_API_KEY` | *(blank)* | Turns on Claude-written summaries |
| `SUMMARY_MODEL` | `claude-haiku-5-5` | Model for summaries |
| `CLINIC_TZ` | `America/Los_Angeles` | The clinic's calendar day |

### Project layout

```
api/
  app/
    main.py        app, health check, router wiring
    db.py          engine + per-request session
    models.py      SQLAlchemy tables (Patient, Note)
    schemas.py     Pydantic contracts and validation
    patients.py    /patients: list, read, create, update, archive, restore
    notes.py       /patients/{id}/notes
    search.py      search across displayed fields and notes
    summary.py     /patients/{id}/summary: facts, masking, template
    dashboard.py   /dashboard and /dashboard/briefing
    ai.py          the one Claude call: time limit, shape check, fallback reasons
    vocabulary.py  the clinical terms the clinic briefing may name
    clinic.py      the clinic's time zone and calendar day
    middleware.py  request logging without query strings
  migrations/      Alembic 0001–0007 (0002 is the seed)
  tests/           pytest against real Postgres
web/
  src/
    main.tsx       providers and routes
    api.ts         typed API client and query hooks
    theme.ts       brand palette
    patientForm.tsx  form state and client-side validation
    components/    Layout, Chart, NotesPanel, SummaryPanel, SearchBox, HelpModal, PatientAvatar
    dashboard/     dependency-free charts (bars, columns, map)
    pages/         Dashboard, Patients, PatientDetail, NewPatient, NotFound
  nginx.conf       serves the build, proxies /api
docker-compose.yml
```


## 🤝 How it was built

I directed this project and used two AI coding agents with separate jobs. **Claude** (Anthropic) wrote most of the implementation from my plan. **Codex** (OpenAI) acted as an independent reviewer: at every milestone it rebuilt the app from a clean checkout, ran the tests, clicked through the UI at desktop and phone widths, and filed findings. I set the requirements, made the product and design calls, reviewed every screen myself, and approved each milestone before it was committed.

The review loop caught real problems before they shipped. Two examples:

- Deleting every patient would have re-seeded them on the next restart. The seed became a migration that runs exactly once.
- nginx was writing search terms (which can be patient names) to its access log. Both nginx and the API now log routes without query strings.

---

All patient data is fictional. Patient pictures: [Notionists](https://heyzoish.gumroad.com/l/notionists) by Zoish (CC0) via [DiceBear](https://www.dicebear.com).
