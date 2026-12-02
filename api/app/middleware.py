"""Request logging: method, path, status and duration. Query strings are left out because
search terms can contain patient names or dates of birth."""

import logging
import time

from fastapi import Request

log = logging.getLogger("bethesda.requests")
logging.basicConfig(level=logging.INFO, format="%(levelname)s [%(name)s] %(message)s")


async def log_requests(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000
    response.headers["Server-Timing"] = f"app;dur={elapsed_ms:.1f}"
    if request.url.path != "/health":
        log.info(
            "%s %s %s %.1fms", request.method, request.url.path, response.status_code, elapsed_ms
        )
    return response
