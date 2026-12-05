# Bethesda EHR guide

Back to the [README](../README.md). This page has the full walkthrough, then the technical details.

## Walkthrough

Start the app with the [README quick start](../README.md#quick-start). The walkthrough uses fictional data and works with the template summaries.

### 1. The dashboard is yours to arrange

The home page (`/`) opens on a **Clinic briefing**, the **Latest notes** across unarchived charts, **Overdue for a visit** (active patients last seen 12 or more months ago) and **New patients** (active patients with no visit yet). Each has **View all**, which opens exactly those patients in the list.

Scroll down for the charts: most common **conditions** and **allergies**, **patients by age**, **where patients live** (a map), and **patients by status**. Click a condition, allergy, town or status to open those patients. Each size shows the data differently: a small card lists the numbers, a medium card draws the chart (bars, age columns or the map), and a large map or status card gets more room. Cards only offer the sizes that add something.

On a desktop, arrange it right on the page: drag a card by its title to move it, click **S**, **M** or **L** to change its size (only the sizes that suit the card are offered), and click **×** to hide it. Small and medium cards line up at the same height; a large card has its row to itself and shows more. Below about 1400 px wide, small cards sit two to a row so titles stay readable. On a phone, cards stack in one column and can be hidden but not moved or resized. **Customize** (top right) shows or hides cards and resets the layout. Your layout stays in this browser.

### 2. Find patients by chart fields and notes

Press **`/`** and type `asthma inhaler`. Every word has to match something about the patient: name, date of birth, age, phone (with or without punctuation), address, allergies, conditions, or the text of a note. When the match came from a note, the row shows that line with the words highlighted.

![Searching 'asthma inhaler' shows each matching patient with the note line that matched](screens/search.png)

Click a column header to sort, again to reverse. The tabs filter by status. The list loads 20 patients at a time; filtering, sorting and paging happen in Postgres, so the browser never loads the whole list.

### 3. A chart that reads like a chart

Click a patient. Allergies appear in red and conditions in blue at the top. Press **Edit**: the same boxes become fields, so nothing on screen moves. Press **Cancel** to go back to reading (the other tabs wait while you edit).

![A patient chart with allergies, conditions and the overview fields](screens/chart.png)

### 4. Notes

Press **`N`**. Type a note, then **Ctrl/⌘ + Enter** to save it. Notes are newest first, with their time. A note's **Archive** button removes it from the chart without losing it; **Show archived notes** brings it back into view.

![The notes tab with a composer and a timeline of notes](screens/notes.png)

### 5. Summary

Click the **Summary** tab (or click outside the note box and press **`S`**). You get the facts (age, blood type, allergies, conditions, last visit) and a three-part narrative: **Snapshot**, **Recent course**, **Follow-up**. The badge identifies Claude or the template. Hover over it for details. The template is available without a key and when the provider fails.

![The summary tab: a three-part narrative and a badge naming who wrote it](screens/summary.png)

### 6. New patient, with real validation

Click **New patient** and type `R2D2` as the first name, then **Add patient**. Each field says what's wrong, in place. The server checks again and has the final say (it can be stricter, for example on email addresses), so a bad request can't get past it.

![The new patient form showing field errors](screens/validation.png)

### 7. Make the window narrow

Shrink the window or open it on a phone. The sidebar becomes a menu, the list folds into compact rows, and charts open full screen. On a desktop, the sidebar also folds to an icon rail and remembers that.

| Dashboard | Patient list |
|---|---|
| ![The dashboard on a phone](screens/mobile-dashboard.png) | ![The patient list on a phone](screens/mobile-list.png) |

Press **`?`** (outside a text box) for every shortcut.

### Keyboard shortcuts

| Key | Action |
|---|---|
| `/` or `Ctrl/⌘ + K` | Focus patient search |
| `Esc` | Clear search or close a chart in read mode |
| `O` · `N` · `S` | Overview · Notes (ready to write) · Summary, in a chart |
| `Ctrl/⌘ + Enter` | Save the note |
| `Tab` | Next field while editing |
| `Enter` or `,` | Add an allergy or condition (a comma adds several) |
| `?` | Help |

All patient data is fictional. Patient pictures: [Notionists](https://heyzoish.gumroad.com/l/notionists) by Zoish (CC0) via [DiceBear](https://www.dicebear.com).

## Architecture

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

- **One origin.** nginx serves the React build and proxies `/api` to FastAPI, so the browser can use one origin.
- **The database is the source of truth.** Search, filters, sorting and paging all run in SQL. The list fetches one page at a time.
- **Server state lives in TanStack Query.** Patient and note mutations invalidate related queries (a new note refreshes that chart, its summary and the dashboard), so this browser stays current without refetching everything. Changes made in another browser show up on the next fetch; there are no live updates yet.
- **Startup order is enforced** by health checks: web waits for api, api waits for db. Migrations, including the seed, run before the API takes requests.

## Requirements map

| Requirement | Where |
|---|---|
| React + TypeScript (Vite), FastAPI, PostgreSQL | `web/`, `api/` |
| Lint, format, strict TypeScript | oxlint + Prettier (`web`), Ruff (`api`), `tsconfig` strict |
| `GET /health` | `api/app/main.py` |
| Schema anyone can recreate, realistic seed | Alembic `api/migrations/` (0002 seeds 120 patients) |
| Patient CRUD, paginated list | `api/app/patients.py` |
| Responsive header, sidebar, main area | `web/src/components/Layout.tsx` |
| Patient list: name, age, last visit, status | `web/src/pages/Patients.tsx` |
| Search, filter, sorting, pagination, 100+ patients | SQL in `api/app/search.py` and `api/app/patients.py`; debounced, non-blocking search box |
| Validation with useful errors | `api/app/schemas.py` ↔ `web/src/patientForm.tsx` (browser checks first, server has the final say) |
| `/`, `/patients`, `/patients/:id`, 404 | `web/src/main.tsx` |
| Notes: add, list, delete | `api/app/notes.py`, `web/src/components/NotesPanel.tsx` |
| Summary with narrative, allergies, conditions | `api/app/summary.py`, `web/src/components/SummaryPanel.tsx` |
| Create and edit patients | `web/src/components/Chart.tsx`, `web/src/pages/NewPatient.tsx` |
| Dockerfiles, Compose, `.env.example` | `api/Dockerfile`, `web/Dockerfile`, `docker-compose.yml` |
| **Stretch:** filters and sorting as API parameters | `GET /patients?status=&sort=&order=` |
| **Stretch:** request logging middleware | `api/app/middleware.py` |
| **Stretch:** Alembic migrations | `api/migrations/` |
| **Stretch:** status visualized in a chart | Dashboard → Patients by status (and other profile charts) |
| **Stretch:** advanced search | Every displayed field plus note text, with the reason shown |
| **Stretch:** API tests | 61 pytest tests against a real Postgres |
| **Stretch:** code splitting, lazy loading | Patient pictures load on demand |

## Design tradeoffs

| Decision | Why | What it costs |
|---|---|---|
| **Delete archives** (patients and notes) | Archiving preserves records after a misclick. Restore a patient from the Archived filter or view an archived note with **Show archived notes**. | Real erasure would be a separate, audited admin action. |
| **Status and archive are separate** | *Active / Inactive / Deceased* is the patient's standing with the practice. *Archived* is "hide this record". A deceased patient's chart is kept and takes no new notes. | One more concept to explain; the `?` beside Status does. |
| **Search runs in Postgres, across everything shown** | Front-desk staff search by whatever they have: a phone number, a birthday, "the asthma patient". Doing it in SQL limits the browser to the current page. | `ILIKE` scans; at tens of thousands of patients I'd add trigram indexes. |
| **Validation lives on both sides** | The browser gives instant feedback on the common mistakes; the server is the authority and can be stricter. Names accept any language (`José`, `O'Brien-St. John`) but not digits. | Two copies of the rules to keep in step. |
| **Edit in place** | Reading and editing a chart use the same boxes, so the eye doesn't have to find anything again. New patient is the same layout, empty. | A custom layout instead of a stock form. |
| **AI is optional, bounded and honest** | One attempt, 10-second limit, shape-checked reply. If the provider is unavailable or the reply fails validation, the app uses a template and reports the reason. | Template prose is plainer than Claude's. |
| **Two AI payloads, each as small as it can be** | A **chart summary** never sends structured identifiers (name, birth date, contact, address); it sends that patient's note text, allergies and conditions with the full name, emails and phone numbers masked first. The **clinic briefing** sends only counts, plus condition, allergy and town names from the clinical vocabulary and mapped Oregon towns when at least five patients share them, so no chart text goes in it. | Masking chart text is best effort and can miss identifying details. This demo uses fictional records. |
| **No query strings in logs** | Search terms contain names and birthdays. The API logs route templates (`/patients/{patient_id}`); nginx access logs omit queries and referrers. | Less detail when debugging a specific search. |
| **The clinic's calendar day is "today"** | Containers run in UTC; an 11 PM visit in Oregon is still that day in Oregon. `CLINIC_TZ` sets it. | One more setting, with a default. |
| **The seed is a migration** | Alembic's version table makes it run exactly once, so deleting every patient doesn't re-seed them on restart. | Changing the seed means a new migration. |
| **Generated patient pictures** | Faces make a list scannable, but real photos next to fictional records would mislead. These are CC0 illustrations drawn in the browser from the patient's id. | Decorative only. |
| **A real map for towns** | Leaflet with OpenStreetMap tiles, loaded only when the map card is shown. Town coordinates are built in, so no geocoding service sees addresses; the tile server sees only the map area. | Needs internet for the map background; offline, the circles still show on a blank map. |
| **Dashboard layout in `localStorage`** | Each person arranges their own view with no accounts or server state needed. | It doesn't follow you to another browser; with user accounts it would move to the server. |

## API

Open [Swagger](http://localhost:8080/api/docs) or [ReDoc](http://localhost:8080/api/redoc). The paths below are relative to `/api`.

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | `{"status": "ok"}` |
| GET | `/patients` | `q` (search), `status`, `archived=true` (only archived), `visit` (`overdue` · `new`), `sort` (`name` · `dob` · `last_visit` · `status`), `order` (`asc` · `desc`), `page`, `page_size` (≤ 100) |
| GET | `/patients/{id}` | 404 if missing |
| POST | `/patients` | 201 · 422 with per-field errors |
| PUT | `/patients/{id}` | full replace · 404 · 422 |
| DELETE | `/patients/{id}` | **archives** the patient (chart and notes kept); 404 if missing or already archived |
| POST | `/patients/{id}/restore` | un-archives |
| GET | `/patients/{id}/notes` | newest first; `include_archived=true` adds archived notes |
| POST | `/patients/{id}/notes` | `{body, taken_at?}`; `taken_at` defaults to now and can't be in the future; 409 if the chart is archived or the patient is deceased |
| DELETE | `/patients/{id}/notes/{note_id}` | **archives** the note; 404 unless it's an active note of that patient; 409 as above |
| GET | `/patients/{id}/summary` | facts plus a three-part `narrative`; `source` is `ai` or `template`, with a `fallback_reason` when the template wrote it |
| GET | `/dashboard` | status counts, latest notes, overdue patients, never-seen patients, and a `profile` (ages, sex, blood types, top allergies and conditions, towns) |
| GET | `/dashboard/briefing` | a short clinic-wide summary written from counts and reviewed clinical terms only |

### Search, validation and summaries in detail

**Search** (`q`). Each word must match a patient field (name, date of birth or last visit as displayed, age, sex, status, phone with or without punctuation, email, address, blood type, allergies, conditions) or one of their active notes. When a patient matches only through a note, the row includes `note_match` so the UI can show why. An exact date such as `03/14/1951` matches date of birth.

**Validation** (`POST /patients` and `PUT /patients/{id}`; the UI checks the same fields first).

- First name, last name and city: letters in any language, plus spaces, hyphens, apostrophes and periods.
- Dates are `YYYY-MM-DD`. Date of birth can't be in the future or more than 130 years ago. Last visit can't be in the future or before birth.
- Sex is required (female or male).
- Phone must be a 10-digit US number and is stored as `(541) 555-0142`.
- State must be a US state or territory code; ZIP is five digits or ZIP+4 (`12345-6789`).
- Records saved before these rules are returned as stored.

**Summaries.** The facts come straight from the database. With `ANTHROPIC_API_KEY` set, Claude (`claude-haiku-5-5`, override with `SUMMARY_MODEL`) writes the narrative in one attempt with a 10-second limit. A timeout, error, or cut-off or malformed reply falls back to the template, and `fallback_reason` (`no_key`, `unavailable` or `incomplete`) says why. Structured identifiers are never sent. Note text, allergies and conditions are, with the patient's full name, emails and phone numbers masked first; a lone first or last name is masked only as capitalized in the chart and never when it's a month or weekday, so clinical words survive. The API caches successful narratives and reuses them while the prompt remains unchanged and the response is in cache.

**Status** is the patient's standing with the practice: `active`, `inactive` or `deceased`. Archiving is separate and hides a record without changing its status.

## Logging

Each API request is logged with method, route template (`/patients/{patient_id}`, not the record id), status and duration, which is also sent as a `Server-Timing` header. nginx leaves `/api` logging to the API and logs page loads by route. The API request log and nginx access log omit query strings and referrers because search terms can hold names and birthdays.

## Optional AI configuration

Copy `.env.example` to `.env` if you do not have one. Set `ANTHROPIC_API_KEY` in that file. From the repository root, apply the change to the API service:

```bash
docker compose up -d api
```

Use fictional records when trying the provider. The clinic briefing sends aggregate counts and approved category labels. Chart summaries can send note text and clinical labels after best-effort masking. Git ignores `.env`. The template works with the key left blank. See the [summary details](#search-validation-and-summaries-in-detail).

## Reset sample data

Run the following only in the demo checkout you intend to reset. The first command deletes that Compose project's database volume and any changes you made to its patients and notes.

```bash
docker compose down -v
docker compose up --build
```

## Local development

The web app hot-reloads; the API runs from its image, so rebuild it after API changes:

```bash
docker compose up -d db api           # database and API on :8000
cd web && npm ci && npm run dev      # Vite on :5173, proxies /api to :8000
```

After an API change, run `docker compose up -d --build api` from the repository root.

| Variable | Default | Purpose |
|---|---|---|
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `bethesda` | Database credentials |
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
    dashboard/     charts (count lists, bars, columns, split bar) and the town map (Leaflet, loaded on demand)
    pages/         Dashboard, Patients, PatientDetail, NewPatient, NotFound
  nginx.conf       serves the build, proxies /api
docker-compose.yml
```

### Lint and format

Run `npm run lint` and `npm run format` in `web/`. Run `ruff check .` and `ruff format .` in `api/`.

## Findings from independent QA

The review loop caught real problems before they shipped. Two examples:

- Deleting every patient would have re-seeded them on the next restart. The seed became a migration that runs exactly once.
- nginx was writing search terms (which can be patient names) to its access log. Both nginx and the API now log routes without query strings.
