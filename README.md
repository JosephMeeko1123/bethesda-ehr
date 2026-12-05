# Bethesda EHR

A patient dashboard for a small medical practice. Find patients, review and edit charts, and turn clinical notes into readable summaries. All patient data is fictional.

React and TypeScript · FastAPI · PostgreSQL · Docker Compose

## Quick start

Start Docker Desktop or another Docker engine with Compose v2. Then run:

```bash
git clone https://github.com/JosephMeeko1123/bethesda-ehr.git
cd bethesda-ehr
docker compose up --build
```

Once the services start, open [Bethesda EHR](http://localhost:8080). The first run seeds **120 fictional patients**. The app uses template summaries by default and needs no API key or `.env` file. Patient and note changes persist across normal restarts.

### Optional: Claude-written summaries

Everything works without a key: summaries then come from a built-in template. To have Claude write them, add your Anthropic API key and restart the API:

```bash
cp .env.example .env        # then set ANTHROPIC_API_KEY=... in .env
docker compose up -d api
```

Git ignores `.env`. The API uses the key to authenticate requests to Anthropic.

[Swagger API docs](http://localhost:8080/api/docs) · [Health check](http://localhost:8080/api/health) · [Reset sample data](docs/guide.md#reset-sample-data)

## Quick demo

1. **Start on the dashboard.** See the clinic briefing, latest notes, overdue and new patients, and a few charts. On a desktop, drag a card by its title to move it and click **S**, **M** or **L** to resize it. **Customize** shows or hides cards. On a phone, cards stack in one column.
2. **Find a patient.** Press `/` and search for `asthma inhaler`. The result shows the highlighted note text that matched.
3. **Follow the chart.** Open a result, review its allergies and conditions, add a fictional note in **Notes**, then click **Summary**. The narrative covers **Snapshot**, **Recent course**, and **Follow-up**.
4. **Try validation.** Open **New patient**, enter `R2D2` as the first name, and click **Add patient**. The form shows the error beside the field.

![Bethesda dashboard showing the clinic briefing, latest notes, overdue and new patients, and charts](docs/screens/dashboard.png)

[Illustrated walkthrough, mobile views, and keyboard shortcuts](docs/guide.md#walkthrough)

## Key decisions

- **Patient search stays in Postgres.** SQL searches chart fields and notes, applies filters, and sorts and pages the results. The list loads 20 patients at a time.
- **Charts and notes use soft deletion.** Archiving keeps the record. Patients can be restored, and archived notes can be viewed in the chart.
- **The server has the final say on validation.** Inline errors help during entry. FastAPI validates every write.
- **The demo works without a live AI service.** With an Anthropic key, chart summaries send clinical text with best-effort masking. The clinic briefing sends counts and approved shared terms. Both can fall back to templates. [AI setup and data flow](docs/guide.md#optional-ai-configuration)

## Tests

From the repository root, with Docker running:

```bash
docker compose run --rm api pytest
```

The **61 tests** run against a separate PostgreSQL test database. They cover patient and note operations, validation, search, dashboard counts, and summary masking and fallback. AI tests use a fake Claude client.

## How it was built

I set the product direction, made the design decisions, reviewed the app, and approved the changes. Claude wrote most of the implementation. Codex independently rebuilt the app, ran tests, and reviewed the browser flows.

[Architecture, API, requirements map, and local development](docs/guide.md#architecture)
