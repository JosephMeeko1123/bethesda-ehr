"""FastAPI application: wires up routers, request logging and the health check."""

from fastapi import FastAPI

from app import notes, patients
from app.middleware import log_requests

app = FastAPI(title="Bethesda EHR API", version="0.2.0")
app.middleware("http")(log_requests)
app.include_router(patients.router)
app.include_router(notes.router)


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok"}
