"""Login, phase 1B: each person sees what is theirs; admin sees everything.

Criteria US-14, US-15, US-18, US-20, US-21 and UC-12/UC-19/UC-21 from docs/accounts-and-login/01-use-case-specification.md.
"""
import pytest

from models.cycle import Cycle
from services import auth_service as auth

from test_auth import invite, token_from

PASSWORDS = {"ana@example.test": "Velvet-Orbit-Canyon-77", "bruno@example.test": "Quartz-Lantern-Fjord-31"}


def make_member(admin_client, make_client, email, name):
    data = invite(admin_client, email=email, name=name)
    c = make_client()
    r = c.post("/auth/accept-invite", json={"token": token_from(data["link"]), "password": PASSWORDS[email]})
    assert r.status_code == 200, r.text
    return data["user"], c


@pytest.fixture
def ana(admin_client, make_client):
    return make_member(admin_client, make_client, "ana@example.test", "Ana Souza")


@pytest.fixture
def bruno(admin_client, make_client):
    return make_member(admin_client, make_client, "bruno@example.test", "Bruno Lima")


def new_idea(c, name, owner_id=None, **extra):
    payload = {"name": name, **extra}
    if owner_id is not None:
        payload["owner_id"] = owner_id
    else:
        payload["owner_id"] = c.get("/auth/me").json()["owner_id"]
    r = c.post("/ideas/", json=payload)
    assert r.status_code == 201, r.text
    return r.json()


def new_planning(c, idea_id, **extra):
    r = c.post("/planning/", json={"idea_id": idea_id, **extra})
    assert r.status_code == 201, r.text
    return r.json()


# ------------------------------------------------------------------ US-14

def test_member_sees_only_own_ideas_everywhere(ana, bruno, admin_client):
    (ana_u, a), (bruno_u, b) = ana, bruno
    ia = new_idea(a, "Ana idea")
    ib = new_idea(b, "Bruno idea")
    for path in ("/ideas/", "/ideas/list"):
        assert [i["name"] for i in a.get(path).json()] == ["Ana idea"]
    assert a.get(f"/ideas/{ib['id']}").status_code == 404
    assert a.put(f"/ideas/{ib['id']}", json={"name": "hack"}).status_code == 404
    assert a.patch(f"/ideas/{ib['id']}/toggle-active").status_code == 404
    assert {i["name"] for i in admin_client.get("/ideas/").json()} == {"Ana idea", "Bruno idea"}
    assert ia["created_by_user_id"] == ana_u["id"]


def test_idea_given_to_someone_else_stays_visible_to_both(ana, bruno):
    (ana_u, a), (bruno_u, b) = ana, bruno
    idea = new_idea(a, "Shared by ownership", owner_id=bruno_u["owner_id"])
    assert a.get(f"/ideas/{idea['id']}").status_code == 200  # created it
    assert b.get(f"/ideas/{idea['id']}").status_code == 200  # is the owner


def test_owner_change_on_idea_not_created_by_me_hides_it(ana, bruno, admin_client, db_session):
    (ana_u, a), (bruno_u, b) = ana, bruno
    idea = new_idea(admin_client, "Owned by Ana", owner_id=ana_u["owner_id"])
    assert a.get(f"/ideas/{idea['id']}").status_code == 200
    assert a.put(f"/ideas/{idea['id']}", json={"owner_id": bruno_u["owner_id"]}).status_code == 200
    assert a.get(f"/ideas/{idea['id']}").status_code == 404
    assert b.get(f"/ideas/{idea['id']}").status_code == 200


def test_plannings_and_checklist_follow_the_idea(ana, bruno):
    (_, a), (_, b) = ana, bruno
    ib = new_idea(b, "Bruno idea")
    pb = new_planning(b, ib["id"], checklist_items=[{"description": "step"}])
    item_id = pb["checklist_items"][0]["id"]
    for path in ("/planning/", "/planning/plannings"):
        assert a.get(path).json() == []
    assert a.get(f"/planning/{pb['id']}").status_code == 404
    assert a.put(f"/planning/{pb['id']}", json={"details": "x"}).status_code == 404
    assert a.delete(f"/planning/{pb['id']}").status_code == 404
    assert a.post("/planning/", json={"idea_id": ib["id"]}).status_code == 404
    assert a.post(f"/planning/{pb['id']}/checklist", json={"description": "x"}).status_code == 404
    assert a.patch(f"/planning/{pb['id']}/checklist/{item_id}/toggle").status_code == 404
    assert a.put(f"/planning/{pb['id']}/checklist/{item_id}", json={"description": "x"}).status_code == 404
    assert a.delete(f"/planning/{pb['id']}/checklist/{item_id}").status_code == 404
    assert b.get(f"/planning/{pb['id']}").json()["checklist_items"][0]["description"] == "step"


# ------------------------------------------------------------------ US-15

def test_admin_scope_mine(admin_client, ana):
    _, a = ana
    new_idea(a, "Ana idea")
    new_idea(admin_client, "Admin idea")
    assert {i["name"] for i in admin_client.get("/ideas/").json()} == {"Ana idea", "Admin idea"}
    assert [i["name"] for i in admin_client.get("/ideas/", params={"scope": "mine"}).json()] == ["Admin idea"]
    # For a member the parameter doesn't widen anything.
    assert [i["name"] for i in a.get("/ideas/", params={"scope": "all"}).json()] == ["Ana idea"]


# ------------------------------------------------------------------ US-20 / UC-21

def test_categories_and_owners_are_admin_only_for_writes(ana, admin_client):
    ana_u, a = ana
    assert a.get("/category/").status_code == 200
    assert a.post("/category/", json={"name": "X"}).status_code == 403
    cat = admin_client.post("/category/", json={"name": "Video"}).json()
    assert a.put(f"/category/{cat['id']}", json={"name": "Y"}).status_code == 403
    assert a.delete(f"/category/{cat['id']}").status_code == 403

    owners = a.get("/owner/").json()
    assert all(o["account_email"] is None for o in owners)  # a member doesn't see e-mails
    assert all(o["idea_count"] == 0 for o in owners)  # nor how many ideas the others have
    assert a.post("/owner/", json={"name": "New"}).status_code == 403
    assert a.put(f"/owner/{ana_u['owner_id']}", json={"name": "Hack"}).status_code == 403
    assert a.delete(f"/owner/{ana_u['owner_id']}").status_code == 403

    admin_view = {o["id"]: o for o in admin_client.get("/owner/").json()}
    assert admin_view[ana_u["owner_id"]]["account_email"] == "ana@example.test"
    assert admin_view[ana_u["owner_id"]]["has_account"] is True


def test_owner_linked_to_account_cannot_be_deleted(admin_client, ana):
    ana_u, _ = ana
    r = admin_client.delete(f"/owner/{ana_u['owner_id']}")
    assert r.status_code == 409
    assert r.json()["detail"] == ("This owner is linked to ana@example.test's account. "
                                  "Delete that account first, or rename the owner instead.")


def test_deactivated_owner_cannot_receive_new_ideas(admin_client, ana):
    ana_u, _ = ana
    admin_client.post(f"/users/{ana_u['id']}/deactivate")
    r = admin_client.post("/ideas/", json={"name": "New", "owner_id": ana_u["owner_id"]})
    assert r.status_code == 400 and r.json()["detail"] == "This owner's account is deactivated."
    owners = {o["id"]: o for o in admin_client.get("/owner/").json()}
    assert owners[ana_u["owner_id"]]["account_active"] is False


# ------------------------------------------------------------------ US-18 / UC-19

def test_cycles_are_per_person(ana, bruno, admin_client):
    (ana_u, a), (_, b) = ana, bruno
    ca = a.post("/cycle/", json={"name": "Ana cycle", "start_date": "2026-01-01"}).json()
    assert ca["owner_user_id"] == ana_u["id"] and ca["owner_name"] == "Ana Souza" and ca["can_edit"] is True
    assert b.get("/cycle/").json() == []
    assert b.get(f"/cycle/{ca['id']}").status_code == 404
    assert b.put(f"/cycle/{ca['id']}", json={"name": "x"}).status_code == 404
    assert [c["name"] for c in admin_client.get("/cycle/").json()] == ["Ana cycle"]


def test_admin_cannot_bind_planning_invisible_to_cycle_owner(ana, bruno, admin_client):
    (_, a), (_, b) = ana, bruno
    cycle = b.post("/cycle/", json={"name": "Bruno cycle", "start_date": "2026-01-01"}).json()
    pa = new_planning(a, new_idea(a, "Ana idea")["id"], due_date="2026-02-01")
    r = admin_client.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": pa["id"]})
    assert r.status_code == 409 and r.json()["detail"] == "This planning isn't visible to the cycle owner."
    # A member also can't link a planning they can't see (404).
    pb = new_planning(b, new_idea(b, "Bruno idea")["id"], due_date="2026-02-01")
    ca = a.post("/cycle/", json={"name": "Ana cycle", "start_date": "2026-01-01"}).json()
    assert a.post(f"/cycle/{ca['id']}/bind", json={"planning_id": pb["id"]}).status_code == 404


def test_cycle_with_planning_the_owner_cannot_see(ana, bruno):
    """Ana links a planning of hers to her own cycle and then hands the idea (which she didn't
    create) over to Bruno: the cycle stays hers, but the planning becomes "you can't see"."""
    (ana_u, a), (bruno_u, b) = ana, bruno
    idea = new_idea(b, "Bruno made, Ana owns", owner_id=ana_u["owner_id"])
    p = new_planning(a, idea["id"], due_date="2026-02-10", status="Completed")
    cycle = a.post("/cycle/", json={"name": "Ana cycle", "start_date": "2026-01-01", "due_date": "2026-03-01"}).json()
    assert a.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": p["id"]}).status_code == 200
    assert a.put(f"/ideas/{idea['id']}", json={"owner_id": bruno_u["owner_id"]}).status_code == 200

    view = a.get(f"/cycle/{cycle['id']}").json()
    assert view["plannings"] == [] and view["hidden_plannings"] == 1
    assert view["total_plannings"] == 0 and view["progress_percentage"] == 0.0
    assert "Bruno made" not in a.get(f"/cycle/{cycle['id']}").text

    # Date 409 without the name or id of someone else's planning.
    r = a.put(f"/cycle/{cycle['id']}", json={"due_date": "2026-02-01"})
    assert r.status_code == 409
    conflict = r.json()["detail"]["conflicts"][0]
    assert conflict["idea_name"] == "A planning you can't see" and conflict["planning_id"] == 0
    assert "Bruno made" not in r.text

    # "Remove plannings you can't see": unlinks without deleting.
    after = a.delete(f"/cycle/{cycle['id']}/hidden-plannings").json()
    assert after["hidden_plannings"] == 0
    assert b.get(f"/planning/{p['id']}").status_code == 200


def test_my_planning_in_someone_elses_cycle_is_read_only(ana, admin_client):
    ana_u, a = ana
    idea = new_idea(a, "Ana idea")
    p = new_planning(a, idea["id"], due_date="2026-02-10")
    cycle = admin_client.post("/cycle/", json={"name": "Admin cycle", "start_date": "2026-01-01",
                                               "due_date": "2026-03-01",
                                               "description": "Admin's private notes"}).json()
    assert admin_client.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": p["id"]}).status_code == 200
    other = new_planning(admin_client, new_idea(admin_client, "Admin idea")["id"], due_date="2026-02-11")
    admin_client.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": other["id"]})

    listed = a.get("/cycle/").json()
    assert [c["name"] for c in listed] == ["Admin cycle"]
    view = listed[0]
    assert view["can_edit"] is False and view["owner_name"] == "Root Person"
    # UC-19, "the other side": only name, period, owner and my plannings. The description
    # and the count of what I can't see stay with the owner (review of 2026-12-06).
    assert [x["id"] for x in view["plannings"]] == [p["id"]] and view["hidden_plannings"] == 0
    assert view["description"] is None
    owner_view = admin_client.get(f"/cycle/{cycle['id']}").json()
    assert owner_view["description"] == "Admin's private notes" and owner_view["can_edit"] is True

    r = a.put(f"/cycle/{cycle['id']}", json={"name": "Mine now"})
    assert r.status_code == 403
    assert r.json()["detail"] == "This cycle belongs to Root Person. You can only remove your own plannings from it."
    assert a.delete(f"/cycle/{cycle['id']}").status_code == 403

    # The planning's 409 names the cycle, to offer "Remove my planning from this cycle".
    r = a.put(f"/planning/{p['id']}", json={"due_date": "2026-04-01"})
    assert r.status_code == 409 and r.json()["detail"]["conflicts"][0]["cycle_name"] == "Admin cycle"

    r = a.delete(f"/cycle/{cycle['id']}/unbind/{p['id']}")
    assert r.status_code == 200
    assert a.get("/cycle/").json() == []
    assert len(admin_client.get(f"/cycle/{cycle['id']}").json()["plannings"]) == 1  # the admin's one stayed


def test_only_admin_changes_cycle_owner(ana, bruno, admin_client):
    (ana_u, a), (bruno_u, b) = ana, bruno
    cycle = a.post("/cycle/", json={"name": "Ana cycle", "start_date": "2026-01-01"}).json()
    assert a.put(f"/cycle/{cycle['id']}", json={"owner_user_id": bruno_u["id"]}).status_code == 403
    r = admin_client.put(f"/cycle/{cycle['id']}", json={"owner_user_id": bruno_u["id"]})
    assert r.status_code == 200 and r.json()["owner_name"] == "Bruno Lima"
    assert b.get(f"/cycle/{cycle['id']}").json()["can_edit"] is True
    unassigned = admin_client.put(f"/cycle/{cycle['id']}", json={"owner_user_id": None}).json()
    assert unassigned["owner_user_id"] is None and unassigned["owner_name"] is None
    assert b.get("/cycle/").json() == []  # "Unassigned" only for admins


def test_assign_old_cycles_by_majority(ana, bruno, admin_client, db_session):
    (ana_u, a), (bruno_u, b) = ana, bruno
    pa = [new_planning(a, new_idea(a, f"A{i}")["id"]) for i in range(1)]
    pb = [new_planning(b, new_idea(b, f"B{i}")["id"]) for i in range(3)]
    # Old cycles (from before accounts): no owner.
    majority = Cycle(name="Old majority", start_date=auth.utcnow().date())
    tie = Cycle(name="Old tie", start_date=auth.utcnow().date())
    db_session.add_all([majority, tie])
    db_session.commit()
    for p in pb + pa:
        admin_client.post(f"/cycle/{majority.id}/bind", json={"planning_id": p["id"]})
    admin_client.post(f"/cycle/{tie.id}/bind", json={"planning_id": pa[0]["id"]})
    admin_client.post(f"/cycle/{tie.id}/bind", json={"planning_id": pb[0]["id"]})

    assert a.post("/cycle/assign-unowned").status_code == 403
    r = admin_client.post("/cycle/assign-unowned")
    assert r.json() == {"assigned": 1, "still_unassigned": 1}
    cycles = {c["name"]: c for c in admin_client.get("/cycle/").json()}
    assert cycles["Old majority"]["owner_name"] == "Bruno Lima"
    assert cycles["Old tie"]["owner_user_id"] is None
    bruno_view = {c["name"]: c for c in b.get("/cycle/").json()}
    assert bruno_view["Old majority"]["hidden_plannings"] == 1  # Ana's planning


# ------------------------------------------------------------------ US-21

def test_csrf_on_data_routes(ana):
    _, a = ana
    r = a.post("/ideas/", json={"name": "x", "owner_id": 1}, headers={"X-Requested-With": ""})
    assert r.status_code == 403
    r = a.post("/ideas/", json={"name": "x", "owner_id": 1}, headers={"Origin": "https://evil.example"})
    assert r.status_code == 403
