"""
Backend test infrastructure.

The tests ALWAYS run against a separate database, "<DB_NAME>_test", created
in the same `db` container. The main database is never touched:

- before importing the application, DB_NAME is switched to "<DB_NAME>_test";
- the `_guard_test_database` fixture checks that the engine points to a
  database ending in "_test" and aborts the session if it doesn't;
- the tables are created with Base.metadata.create_all and truncated
  (RESTART IDENTITY CASCADE) after each test.

Run: docker compose exec api pytest -q
"""
import os
import sys

import pytest

# /app (API code) on sys.path: modules are imported as in main.py
# ("import models", "from services import ...").
APP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if APP_DIR not in sys.path:
    sys.path.insert(0, APP_DIR)

_MAIN_DB_NAME = os.environ.get("DB_NAME", "")
if not _MAIN_DB_NAME:
    raise RuntimeError("DB_NAME is not set in the container environment.")
TEST_DB_NAME = (
    _MAIN_DB_NAME if _MAIN_DB_NAME.endswith("_test") else f"{_MAIN_DB_NAME}_test"
)
os.environ["DB_NAME"] = TEST_DB_NAME

# Login (phase 1A): the TestClient speaks HTTP (no TLS), so the cookie can't be
# "Secure"; and Argon2id uses low parameters just so the tests run fast.
os.environ["SESSION_COOKIE_SECURE"] = "false"
os.environ.setdefault("APP_ORIGIN", "http://localhost:5173")
os.environ["AUTH_HASH_TIME_COST"] = "1"
os.environ["AUTH_HASH_MEMORY_KIB"] = "1024"
os.environ["AUTH_HASH_PARALLELISM"] = "1"


def _ensure_test_database() -> None:
    import psycopg2
    from psycopg2 import sql

    conn = psycopg2.connect(
        dbname="postgres",
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        host=os.environ["DB_HOST"],
        port=os.environ["DB_PORT"],
    )
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT 1 FROM pg_database WHERE datname = %s", (TEST_DB_NAME,))
            if cur.fetchone() is None:
                cur.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(TEST_DB_NAME)))
    finally:
        conn.close()


_ensure_test_database()

# Only now is the application imported: the engine is born pointing to the test database.
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from database.connection import Base, engine  # noqa: E402
from main import app  # noqa: E402  (imports every route and, with them, every model)


@pytest.fixture(scope="session", autouse=True)
def _guard_test_database():
    db_name = engine.url.database or ""
    if not db_name.endswith("_test"):
        pytest.exit(f"Aborted: engine points to '{db_name}', which is not a test database.", 2)
    # Recreates the tables on every session (only on the _test database, guaranteed above),
    # so that changes to the models (e.g. X02) also apply to the test database.
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture(autouse=True)
def _clean_tables():
    yield
    tables = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


@pytest.fixture
def anon_client():
    """Visitor: no session and without the anti-CSRF headers."""
    with TestClient(app) as c:
        yield c


@pytest.fixture
def client(admin_client):
    """Login (1B): the data routes require a session. Tests that don't deal with
    permissions use a signed-in admin (sees everything, like the app before accounts)."""
    return admin_client


# ---------- simple factories via the API ----------

@pytest.fixture
def owner(client):
    r = client.post("/owner/", json={"name": "Test Owner"})
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture
def category(client):
    r = client.post("/category/", json={"name": "Test Category"})
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture
def make_idea(client, owner):
    def _make(name="Idea", **extra):
        payload = {"name": name, "owner_id": owner["id"], **extra}
        r = client.post("/ideas/", json=payload)
        assert r.status_code == 201, r.text
        return r.json()

    return _make


@pytest.fixture
def make_planning(client, make_idea):
    def _make(idea_id=None, **extra):
        if idea_id is None:
            idea_id = make_idea()["id"]
        r = client.post("/planning/", json={"idea_id": idea_id, **extra})
        assert r.status_code == 201, r.text
        return r.json()

    return _make


@pytest.fixture
def make_cycle(client):
    def _make(name="Cycle", start_date="2026-01-01", due_date=None, **extra):
        payload = {"name": name, "start_date": start_date, **extra}
        if due_date is not None:
            payload["due_date"] = due_date
        r = client.post("/cycle/", json=payload)
        assert r.status_code == 201, r.text
        return r.json()

    return _make


# ---------- login (phase 1A) ----------

AUTH_HEADERS = {"Origin": "http://localhost:5173", "X-Requested-With": "BankOfIdeas"}
ADMIN_EMAIL = "admin@example.test"
ADMIN_PASSWORD = "Plum-Garden-Tiger-42"


@pytest.fixture
def db_session():
    from database.connection import SessionLocal

    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def new_client():
    """A separate browser (its own cookies), already with the anti-CSRF headers."""
    c = TestClient(app)
    c.headers.update(AUTH_HEADERS)
    return c


@pytest.fixture
def make_client():
    clients = []

    def _make():
        c = new_client()
        c.__enter__()
        clients.append(c)
        return c

    yield _make
    for c in clients:
        c.__exit__(None, None, None)


@pytest.fixture
def admin_user(db_session):
    from services import user_service

    return user_service.create_admin(db_session, email=ADMIN_EMAIL, password=ADMIN_PASSWORD, name="Root Person")


@pytest.fixture
def admin_client(make_client, admin_user):
    c = make_client()
    r = c.post("/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, r.text
    return c
