import os

import models  # registra todos os ORM models no Base antes de qualquer query
from fastapi import Depends, FastAPI
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

import auth_config
from auth_deps import csrf_protect, current_user
from database.connection import get_db
from fastapi.middleware.cors import CORSMiddleware

from routes.ideas import router as ideas_router
from routes.category import router as category_router
from routes.owner import router as owner_router
from routes.planning import router as planning_router
from routes.checklist import router as checklist_router
from routes.cycle import router as cycle_router
from routes.auth import router as auth_router
from routes.users import router as users_router

API_VERSION = "1.0.0"

# SEC-12: em produção, sem /docs, /redoc e /openapi.json.
_docs = {} if not auth_config.IS_PRODUCTION else {"docs_url": None, "redoc_url": None, "openapi_url": None}
app = FastAPI(title="Bank of Ideas API", version=API_VERSION, **_docs)

# E01: origens permitidas vindas do ambiente (lista separada por vírgula).
# Com o proxy /api do frontend, o navegador nem precisa de CORS; isto só vale
# para quem chamar a API direto de outra origem.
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

# Login, fase 1B (SEC-05, SEC-12): todas as rotas de dados exigem sessão e a
# checagem anti-CSRF. As exceções públicas ficam só em /auth (status, login,
# logout, token/check, accept-invite, reset-password) e /health.
_SIGNED_IN = [Depends(current_user), Depends(csrf_protect)]
for _router in (ideas_router, category_router, owner_router, planning_router, checklist_router, cycle_router):
    app.include_router(_router, dependencies=_SIGNED_IN)
app.include_router(auth_router)
app.include_router(users_router)

_NO_STORE_PREFIXES = ("/auth", "/users", "/auth-events")


@app.middleware("http")
async def no_store_for_auth(request, call_next):
    """SEC-03: respostas de login e de contas nunca ficam em cache."""
    response = await call_next(request)
    if request.url.path.startswith(_NO_STORE_PREFIXES):
        response.headers["Cache-Control"] = "no-store"
    return response

@app.get("/", dependencies=[Depends(current_user)])
def home():
    return {"message": "API Online"}

@app.get("/health", tags=["Health"])
def health(db: Session = Depends(get_db)):
    """E02: usado pelo healthcheck do Docker. Testa o banco com SELECT 1."""
    try:
        db.execute(text("SELECT 1"))
    except SQLAlchemyError:
        return JSONResponse(status_code=503, content={"status": "error", "database": "unavailable"})
    return {"status": "ok", "database": "ok"}
