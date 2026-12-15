"""Trash (UX review Phase 3, docs/ux-review/01-analysis-plan-and-execution.md).

A deleted planning or cycle stays restorable for 30 days; restoring re-creates it as it was, or
explains why it can't (the idea has another planning). Everyone sees what they deleted; admins
see everything.
"""
from datetime import datetime, timedelta, timezone

from models.trash import TrashItem
from test_visibility import make_member, new_idea


def _trash(client):
    r = client.get("/trash/")
    assert r.status_code == 200, r.text
    return r.json()


def test_deleted_planning_comes_back_whole(client, make_planning, make_cycle):
    cycle = make_cycle(name="Q1", start_date="2027-01-01", due_date="2027-03-31")
    planning = make_planning(
        start_date="2027-01-10",
        due_date="2027-02-01",
        details="Write it",
        checklist_items=[{"description": "a"}, {"description": "b", "due_date": "2027-01-20"}],
    )
    item_a = planning["checklist_items"][0]
    client.patch(f"/planning/{planning['id']}/checklist/{item_a['id']}/toggle")
    assert client.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": planning["id"]}).status_code == 200

    assert client.delete(f"/planning/{planning['id']}").status_code == 204
    assert client.get(f"/planning/{planning['id']}").status_code == 404
    [entry] = _trash(client)
    assert entry["kind"] == "planning" and entry["original_id"] == planning["id"]
    assert entry["title"] == planning["idea"]["name"]

    r = client.post(f"/trash/{entry['id']}/restore")
    assert r.status_code == 200, r.text
    assert r.json() == {"kind": "planning", "restored_id": planning["id"], "skipped": []}
    back = client.get(f"/planning/{planning['id']}").json()
    assert back["details"] == "Write it" and back["due_date"] == "2027-02-01"
    assert [(i["description"], i["is_done"], i["due_date"]) for i in back["checklist_items"]] == [
        ("a", True, None),
        ("b", False, "2027-01-20"),
    ]
    assert [p["id"] for p in client.get(f"/cycle/{cycle['id']}").json()["plannings"]] == [planning["id"]]
    assert _trash(client) == []


def test_planning_restore_refused_when_the_idea_has_another(client, make_idea, make_planning):
    idea = make_idea()
    planning = make_planning(idea_id=idea["id"])
    client.delete(f"/planning/{planning['id']}")
    make_planning(idea_id=idea["id"])  # a new planning for the same idea
    [entry] = _trash(client)
    r = client.post(f"/trash/{entry['id']}/restore")
    assert r.status_code == 409
    assert "already has another planning" in r.json()["detail"]
    assert len(_trash(client)) == 1  # still there, nothing lost


def test_deleted_cycle_comes_back_with_its_plannings(client, make_planning, make_cycle):
    cycle = make_cycle(name="Launch", start_date="2027-01-01", due_date="2027-03-31")
    keep = make_planning(due_date="2027-02-01")
    gone = make_planning(due_date="2027-02-02")
    for p in (keep, gone):
        client.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": p["id"]})
    assert client.delete(f"/cycle/{cycle['id']}").status_code == 204
    client.delete(f"/planning/{gone['id']}")  # deleted in the meantime: not re-linked, not an error

    cycle_entry = next(e for e in _trash(client) if e["kind"] == "cycle")
    r = client.post(f"/trash/{cycle_entry['id']}/restore")
    assert r.status_code == 200, r.text
    assert r.json()["restored_id"] == cycle["id"]
    back = client.get(f"/cycle/{cycle['id']}").json()
    assert back["name"] == "Launch" and [p["id"] for p in back["plannings"]] == [keep["id"]]


def test_cycle_restore_skips_plannings_whose_dates_moved_out(client, make_planning, make_cycle):
    cycle = make_cycle(name="Jan", start_date="2027-01-01", due_date="2027-01-31")
    planning = make_planning(due_date="2027-01-15")
    client.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": planning["id"]})
    client.delete(f"/cycle/{cycle['id']}")
    client.put(f"/planning/{planning['id']}", json={"due_date": "2027-05-01"})
    [entry] = _trash(client)
    r = client.post(f"/trash/{entry['id']}/restore").json()
    assert r["skipped"] == [planning["idea"]["name"]]
    assert client.get(f"/cycle/{cycle['id']}").json()["plannings"] == []


def test_each_person_sees_only_what_they_deleted(admin_client, make_client):
    ana_user, ana = make_member(admin_client, make_client, "ana@example.test", "Ana Souza")
    bruno_user, bruno = make_member(admin_client, make_client, "bruno@example.test", "Bruno Lima")
    idea = new_idea(ana, "Ana's idea")
    planning = ana.post("/planning/", json={"idea_id": idea["id"]}).json()
    ana.delete(f"/planning/{planning['id']}")
    assert [e["title"] for e in _trash(ana)] == ["Ana's idea"]
    assert _trash(bruno) == []
    [entry] = _trash(admin_client)
    assert entry["deleted_by_name"] == "Ana Souza"
    assert bruno.post(f"/trash/{entry['id']}/restore").status_code == 404


def test_items_older_than_30_days_are_purged(client, make_planning, db_session):
    planning = make_planning()
    client.delete(f"/planning/{planning['id']}")
    db_session.query(TrashItem).update({TrashItem.deleted_at: datetime.now(timezone.utc) - timedelta(days=31)})
    db_session.commit()
    assert _trash(client) == []
    assert db_session.query(TrashItem).count() == 0


def test_delete_forever(client, make_planning):
    planning = make_planning()
    client.delete(f"/planning/{planning['id']}")
    [entry] = _trash(client)
    assert client.delete(f"/trash/{entry['id']}").status_code == 204
    assert _trash(client) == []
    assert client.post(f"/trash/{entry['id']}/restore").status_code == 404
