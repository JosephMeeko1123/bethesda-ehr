"""Request logging: method, route, status and duration. The route template is logged
(`/patients/{patient_id}`), not the raw path or query string, so logs carry no record ids,
search terms, names or dates of birth."""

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
    route = getattr(request.scope.get("route"), "path", "(unmatched)")
    if route != "/health":
        log.info("%s %s %s %.1fms", request.method, route, response.status_code, elapsed_ms)
    return response
