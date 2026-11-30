"""Configuração do login, lida do ambiente (docs/auth/CASOS_DE_USO.md, seção 9).

Variáveis:
- APP_ENV: "production" exige AUTH_SECRET_KEY. Qualquer outro valor = desenvolvimento.
- APP_ORIGIN: origem pública do app (ex.: https://ideas.example.test). Usada na
  checagem de origem (SEC-05) e para montar links de convite/reset. A API nunca
  deriva esquema ou host da requisição.
- AUTH_SECRET_KEY: chave do HMAC do controle de tentativas (SEC-06/R-29).
- SESSION_COOKIE_SECURE: "false" só em desenvolvimento/teste sem HTTPS.
- SESSION_IDLE_HOURS, SESSION_ABSOLUTE_HOURS, SESSION_PERSISTENT_DAYS,
  SESSION_PERSISTENT_ABSOLUTE_DAYS: tempos de sessão (SEC-04, D-10).
- AUTH_LOG_RETENTION_DAYS: retenção do log de segurança (SEC-10).
- AUTH_HASH_TIME_COST / AUTH_HASH_MEMORY_KIB / AUTH_HASH_PARALLELISM: parâmetros
  do Argon2id (padrão OWASP/argon2-cffi: 3 / 65536 / 4). Os testes usam valores
  baixos para rodar rápido.
"""
import logging
import os
from datetime import timedelta

log = logging.getLogger("auth")


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name, "").strip()
    return int(raw) if raw else default


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name, "").strip().lower()
    if not raw:
        return default
    return raw in ("1", "true", "yes", "on")


APP_ENV = os.getenv("APP_ENV", "development").strip().lower()
IS_PRODUCTION = APP_ENV == "production"

APP_ORIGIN = os.getenv("APP_ORIGIN", "http://localhost:5173").strip().rstrip("/")

_DEV_SECRET = "dev-only-insecure-auth-secret-key-change-me"
AUTH_SECRET_KEY = os.getenv("AUTH_SECRET_KEY", "").strip()
if not AUTH_SECRET_KEY:
    if IS_PRODUCTION:
        raise RuntimeError(
            "AUTH_SECRET_KEY is required when APP_ENV=production. "
            "Generate one with: python -c \"import secrets; print(secrets.token_urlsafe(48))\""
        )
    log.warning("AUTH_SECRET_KEY not set; using an insecure development key.")
    AUTH_SECRET_KEY = _DEV_SECRET

SESSION_COOKIE_NAME = "boi_session"
SESSION_COOKIE_SECURE = _env_bool("SESSION_COOKIE_SECURE", True)

SESSION_IDLE = timedelta(hours=_env_int("SESSION_IDLE_HOURS", 12))
SESSION_ABSOLUTE = timedelta(hours=_env_int("SESSION_ABSOLUTE_HOURS", 24))
SESSION_PERSISTENT_IDLE = timedelta(days=_env_int("SESSION_PERSISTENT_DAYS", 7))
SESSION_PERSISTENT_ABSOLUTE = timedelta(days=_env_int("SESSION_PERSISTENT_ABSOLUTE_DAYS", 30))
# last_seen_at é gravado no máximo a cada 5 minutos.
SESSION_TOUCH_INTERVAL = timedelta(minutes=5)

INVITE_TTL = timedelta(hours=72)
RESET_TTL_ADMIN = timedelta(hours=24)
RESET_TTL_CLI = timedelta(hours=1)

# UC-14: 5 falhas seguidas por e-mail em 15 min; 100 falhas por IP em 15 min.
LOCKOUT_WINDOW = timedelta(minutes=15)
LOCKOUT_FAILURES = 5
IP_WINDOW = timedelta(minutes=15)
IP_FAILURES = 100

AUTH_LOG_RETENTION_DAYS = _env_int("AUTH_LOG_RETENTION_DAYS", 365)
LOGIN_ATTEMPT_RETENTION = timedelta(hours=24)
CLEANUP_INTERVAL = timedelta(hours=1)

HASH_TIME_COST = _env_int("AUTH_HASH_TIME_COST", 3)
HASH_MEMORY_KIB = _env_int("AUTH_HASH_MEMORY_KIB", 65536)
HASH_PARALLELISM = _env_int("AUTH_HASH_PARALLELISM", 4)
# SEC-01: no máximo 2 hashes ao mesmo tempo por processo.
HASH_CONCURRENCY = 2

CSRF_HEADER = "X-Requested-With"
CSRF_HEADER_VALUE = "BankOfIdeas"
