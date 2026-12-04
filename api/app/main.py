"""FastAPI application: wires up routers, request logging and the health check."""

from fastapi import FastAPI

from app import dashboard, notes, patients, summary
from app.middleware import log_requests

app = FastAPI(title="Bethesda EHR API", version="0.4.0")
app.middleware("http")(log_requests)
app.include_router(patients.router)
app.include_router(notes.router)
app.include_router(summary.router)
app.include_router(dashboard.router)


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok"}
