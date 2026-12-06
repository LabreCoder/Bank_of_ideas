"""B08 — listings without N+1 queries (the idea's category/owner loaded together)."""
from contextlib import contextmanager

import pytest
from sqlalchemy import event

from database.connection import engine


@contextmanager
def count_selects():
    statements = []

    def _before(conn, cursor, statement, *args):
        if statement.lstrip().upper().startswith("SELECT"):
            # Login (1B): every request checks the session (user_session + app_user).
            # Fixed cost per request, outside what this test measures (N+1 in the lists).
            if "FROM user_session" in statement or ("FROM app_user" in statement and "app_user.id = " in statement):
                return
            statements.append(statement)

    event.listen(engine, "before_cursor_execute", _before)
    try:
        yield statements
    finally:
        event.remove(engine, "before_cursor_execute", _before)


@pytest.fixture
def plannings_with_distinct_relations(client):
    """N plannings, each with its own owner and category (the identity map doesn't help)."""
    ids = []
    for i in range(4):
        owner = client.post("/owner/", json={"name": f"O{i}"}).json()
        category = client.post("/category/", json={"name": f"C{i}"}).json()
        idea = client.post(
            "/ideas/", json={"name": f"I{i}", "owner_id": owner["id"], "category_id": category["id"]}
        ).json()
        ids.append(client.post("/planning/", json={"idea_id": idea["id"]}).json()["id"])
    return ids


def test_list_plannings_constant_queries(client, plannings_with_distinct_relations):
    with count_selects() as selects:
        r = client.get("/planning/")
    assert r.status_code == 200
    assert len(r.json()) == 4
    assert len(selects) == 1, f"{len(selects)} SELECTs:\n" + "\n---\n".join(selects)


def test_get_planning_single_query(client, plannings_with_distinct_relations):
    with count_selects() as selects:
        r = client.get(f"/planning/{plannings_with_distinct_relations[0]}")
    assert r.status_code == 200
    assert len(selects) == 1, f"{len(selects)} SELECTs"


def test_list_cycles_constant_queries(client, plannings_with_distinct_relations):
    cycle = client.post("/cycle/", json={"name": "C", "start_date": "2026-01-01"}).json()
    for pid in plannings_with_distinct_relations:
        assert client.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": pid}).status_code == 200
    with count_selects() as selects:
        r = client.get("/cycle/")
    assert r.status_code == 200
    assert len(r.json()[0]["plannings"]) == 4
    # 1 query for cycles + plannings and 1, fixed, for the owner names (login 1B).
    assert len(selects) == 2, f"{len(selects)} SELECTs"
    # More cycles don't increase the number of queries.
    client.post("/cycle/", json={"name": "C2", "start_date": "2026-01-01"})
    with count_selects() as selects2:
        client.get("/cycle/")
    assert len(selects2) == 2, f"{len(selects2)} SELECTs"
