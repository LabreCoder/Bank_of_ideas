"""Fixes from the 2026-12-06 review (database, backend and frontend reviewed by agents).

Each test reproduces the problem found: before the fix it failed.
"""
import pytest
from fastapi import HTTPException

from database.connection import SessionLocal
from models.cycle import Cycle, cycle_planning
from models.onboarding import UserOnboarding
from models.user import AppUser
from schemas.cycle import CyclePlanningBind
from services import cycle_service


# ------------------------------------------------- bind with a proposed due date


def _bind(client, cycle_id, planning_id, confirm=False):
    return client.post(
        f"/cycle/{cycle_id}/bind",
        json={"planning_id": planning_id, "confirm_candidate_due_date": confirm},
    )


def test_bind_candidate_before_planning_start_is_409(client, make_cycle, make_planning):
    # Before: the bind stored due 2027-03-31 on a planning that starts on 2027-05-01.
    cycle = make_cycle(start_date="2027-01-01", due_date="2027-03-31")
    planning = make_planning(start_date="2027-05-01")
    r = _bind(client, cycle["id"], planning["id"], confirm=True)
    assert r.status_code == 409, r.text
    assert "earlier than the planning start_date" in r.json()["detail"]["message"]
    saved = client.get(f"/planning/{planning['id']}").json()
    assert saved["due_date"] is None and saved["start_date"] == "2027-05-01"
    # And the planning stays editable (before: 422 on any PUT).
    assert client.put(f"/planning/{planning['id']}", json={"details": "x"}).status_code == 200


def test_bind_checklist_candidate_before_planning_start_is_409(client, make_cycle, make_planning):
    cycle = make_cycle(start_date="2027-01-01", due_date="2027-03-31")
    planning = make_planning(
        start_date="2027-03-01", checklist_items=[{"description": "a", "due_date": "2027-02-01"}]
    )
    r = _bind(client, cycle["id"], planning["id"], confirm=True)
    assert r.status_code == 409, r.text
    assert r.json()["detail"]["conflicts"][0]["origin"] == "checklist"
    assert client.get(f"/planning/{planning['id']}").json()["due_date"] is None


def test_bind_candidate_outside_another_cycle_is_409(client, make_cycle, make_planning):
    # The planning (no due date) is already in a cycle that starts on 2027-01-01 and has no
    # end. The due date proposed by a December cycle (2026-12-31) would fall outside the
    # first cycle and lock its dates.
    planning = make_planning()
    open_cycle = make_cycle(name="Jan open", start_date="2027-01-01")  # no end: links directly
    assert client.post(f"/cycle/{open_cycle['id']}/bind", json={"planning_id": planning["id"]}).status_code == 200
    dec = make_cycle(name="Dec", start_date="2026-12-01", due_date="2026-12-31")
    r = _bind(client, dec["id"], planning["id"], confirm=True)
    assert r.status_code == 409, r.text
    assert "Jan open" in r.json()["detail"]["message"]
    assert client.get(f"/planning/{planning['id']}").json()["due_date"] is None


def test_bind_valid_candidate_still_works(client, make_cycle, make_planning):
    cycle = make_cycle(start_date="2027-01-01", due_date="2027-03-31")
    planning = make_planning(start_date="2027-01-10")
    r = _bind(client, cycle["id"], planning["id"], confirm=True)
    assert r.status_code == 200, r.text
    assert client.get(f"/planning/{planning['id']}").json()["due_date"] == "2027-03-31"


def test_concurrent_bind_is_400_not_500(client, make_cycle, make_planning, db_session):
    """Double click / two tabs: both pass the "already bound" check; the
    second one hit the primary key of cycle_planning and answered 500."""
    cycle = make_cycle()  # no due date: links directly
    planning = make_planning()
    admin = db_session.query(AppUser).filter(AppUser.role == "admin").one()
    stale = db_session.get(Cycle, cycle["id"])
    assert list(stale.plannings) == []  # this session "saw" the cycle empty

    other = SessionLocal()  # the other request links first
    other.execute(cycle_planning.insert().values(cycle_id=cycle["id"], planning_id=planning["id"]))
    other.commit()
    other.close()

    with pytest.raises(HTTPException) as exc:
        cycle_service.bind_planning_to_cycle(
            db_session, admin, cycle["id"], CyclePlanningBind(planning_id=planning["id"])
        )
    assert exc.value.status_code == 400
    assert exc.value.detail == "Planning is already bound to this cycle."


# ------------------------------------------------------- tour that disappeared


def test_closing_a_tour_that_no_longer_exists_works(client, db_session):
    """A renamed/removed tour stayed stored; even closing the tour gave 422.
    Since the tour upgrade (U-1) the frontend owns the catalog and ignores unknown
    tours; the backend must still let the person close or clear them."""
    assert client.put("/auth/me/onboarding", json={"current_tour": "ideas", "active": True}).status_code == 200
    admin = db_session.query(AppUser).filter(AppUser.role == "admin").one()
    row = db_session.get(UserOnboarding, admin.id)
    row.current_tour = "oldtour"
    row.current_step = "X-01"
    db_session.commit()

    r = client.put("/auth/me/onboarding", json={"active": False})
    assert r.status_code == 200, r.text
    assert r.json()["active"] is False
    r = client.put("/auth/me/onboarding", json={"current_tour": None})
    assert r.status_code == 200, r.text
    assert r.json()["current_tour"] is None
    db_session.expire_all()
    row = db_session.get(UserOnboarding, admin.id)
    assert row.current_tour is None and row.current_step is None


# ------------------------------------------- inputs the database refuses


def test_nul_character_is_422_not_500(client, owner, anon_client):
    r = client.post("/ideas/", json={"name": "a\u0000b", "owner_id": owner["id"]})
    assert r.status_code == 422, r.text
    r = anon_client.post(
        "/auth/login",
        json={"email": "x\u0000@example.test", "password": "whatever-123"},
        headers={"Origin": "http://localhost:5173", "X-Requested-With": "BankOfIdeas"},
    )
    assert r.status_code in (401, 422), r.text


def test_huge_id_is_422_not_500(client, owner):
    r = client.post("/ideas/", json={"name": "x", "owner_id": owner["id"], "category_id": 2**31})
    assert r.status_code == 422, r.text


# --------------------------------------------------- checklist position


def test_moving_a_checklist_item_renumbers(client, make_planning):
    planning = make_planning(
        checklist_items=[{"description": "A"}, {"description": "B"}, {"description": "C"}]
    )
    items = {i["description"]: i["id"] for i in planning["checklist_items"]}
    r = client.put(f"/planning/{planning['id']}/checklist/{items['C']}", json={"position": 0})
    assert r.status_code == 200, r.text
    got = [(i["description"], i["position"]) for i in r.json()["checklist_items"]]
    assert got == [("C", 0), ("A", 1), ("B", 2)]
    r = client.put(f"/planning/{planning['id']}/checklist/{items['A']}", json={"position": -1})
    assert r.status_code == 422


# ------------------------------------------- rules in the database itself (0008)


def test_database_rejects_impossible_data(make_planning, make_cycle, db_session):
    """Even a path forgotten in the code can't store impossible data."""
    from sqlalchemy import text
    from sqlalchemy.exc import IntegrityError

    planning = make_planning(start_date="2027-05-01")
    cycle = make_cycle(start_date="2027-01-01")
    for sql, params in [
        ("UPDATE planning SET due_date = '2027-01-01' WHERE id = :id", {"id": planning["id"]}),
        ("UPDATE planning SET status = 'Whatever' WHERE id = :id", {"id": planning["id"]}),
        ("UPDATE cycle SET due_date = '2026-12-01' WHERE id = :id", {"id": cycle["id"]}),
    ]:
        with pytest.raises(IntegrityError):
            db_session.execute(text(sql), params)
            db_session.flush()
        db_session.rollback()
