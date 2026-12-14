import os

import models  # registers every ORM model on Base before any query
from fastapi import Depends, FastAPI
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import DataError, IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

import auth_config
from auth_deps import csrf_protect, current_user
from database.connection import get_db
from fastapi.middleware.cors import CORSMiddleware
from i18n import LanguageMiddleware, tr

from routes.ideas import router as ideas_router
from routes.category import router as category_router
from routes.owner import router as owner_router
from routes.planning import router as planning_router
from routes.checklist import router as checklist_router
from routes.cycle import router as cycle_router
from routes.auth import router as auth_router
from routes.users import router as users_router
from routes.trash import router as trash_router

API_VERSION = "1.0.0"

# SEC-12: in production, no /docs, /redoc or /openapi.json.
_docs = {} if not auth_config.IS_PRODUCTION else {"docs_url": None, "redoc_url": None, "openapi_url": None}
app = FastAPI(title="Bank of Ideas API", version=API_VERSION, **_docs)

# E01: allowed origins come from the environment (comma-separated list).
# With the frontend's /api proxy, the browser doesn't even need CORS; this only matters
# for whoever calls the API directly from another origin.
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Translation (docs/translation/01-analysis-plan-and-execution.md, Part 2 §4): the language of each
# request comes from Accept-Language ("pt…" = Brazilian Portuguese, anything else or none = English).
# Pure ASGI middleware: the routes, dependencies, body validation and exception handlers inside it
# all see the language.
app.add_middleware(LanguageMiddleware)

# Login, phase 1B (SEC-05, SEC-12): every data route requires a session and the
# anti-CSRF check. The public exceptions are only in /auth (status, login,
# logout, token/check, accept-invite, reset-password) and /health.
_SIGNED_IN = [Depends(current_user), Depends(csrf_protect)]
for _router in (ideas_router, category_router, owner_router, planning_router, checklist_router, cycle_router, trash_router):
    app.include_router(_router, dependencies=_SIGNED_IN)
app.include_router(auth_router)
app.include_router(users_router)

_NO_STORE_PREFIXES = ("/auth", "/users", "/auth-events")


# Review of 2026-12-06: inputs that Pydantic accepts but the database refuses
# used to become 500. Now they answer with the right error, without internal details.
@app.exception_handler(DataError)
async def _data_error(request, exc):
    # E.g. id >= 2^31 in an integer field ("integer out of range").
    return JSONResponse(status_code=422, content={"detail": tr("One of the values is not valid.")})


@app.exception_handler(IntegrityError)
async def _integrity_error(request, exc):
    # Two writes at the same time hitting a unique rule (e.g. the same
    # e-mail in two tabs). The expected cases already have their own message in the service.
    return JSONResponse(
        status_code=409,
        content={"detail": tr("This change conflicts with data saved at the same time. Reload and try again.")},
    )


@app.exception_handler(ValueError)
async def _value_error(request, exc):
    # The PostgreSQL driver refuses the NUL character (\x00) in text with a ValueError.
    # Any other ValueError is still a programming error (500).
    if "NUL (0x00)" in str(exc):
        return JSONResponse(status_code=422, content={"detail": tr("Text can't contain the NUL character.")})
    raise exc


@app.middleware("http")
async def no_store_for_auth(request, call_next):
    """SEC-03: login and account responses are never cached."""
    response = await call_next(request)
    if request.url.path.startswith(_NO_STORE_PREFIXES):
        response.headers["Cache-Control"] = "no-store"
    return response

@app.get("/", dependencies=[Depends(current_user)])
def home():
    return {"message": "API Online"}

@app.get("/health", tags=["Health"])
def health(db: Session = Depends(get_db)):
    """E02: used by the Docker healthcheck. Tests the database with SELECT 1."""
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        return JSONResponse(status_code=503, content={"status": "error", "database": "unavailable"})
    return {"status": "ok", "database": "ok"}
