from fastapi import FastAPI

from app import patients

app = FastAPI(title="Bethesda EHR API", version="0.1.0")
app.include_router(patients.router)


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok"}
