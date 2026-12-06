"""Guided tours: platform + one per area, without looking at the data.

docs/tours-and-help/04-plan-and-execution.md §9.
"""
import threading

from models.onboarding import UserOnboarding
from conftest import new_client
from services.onboarding_service import MAX_STEPS

from test_visibility import ana, bruno, make_member, new_idea, new_planning  # noqa: F401

URL = "/auth/me/onboarding"
TOUR_NAMES = ["platform", "dashboard", "ideas", "planning", "cycles", "settings"]
MEMBER_PLATFORM = ["P-01", "P-02", "P-04", "P-05", "P-06", "P-07", "P-08", "P-09"]
ADMIN_PLATFORM = ["P-01", "P-02", "P-03", "P-04", "P-05", "P-06", "P-07", "P-08", "P-09"]


def fresh(body):
    return {k: body[k] for k in ("welcome_seen", "active", "current_tour", "current_step")}


NOTHING = {"welcome_seen": False, "active": False, "current_tour": None, "current_step": None}


def test_new_member_sees_welcome_and_all_tours(ana):
    _, a = ana
    body = a.get(URL).json()
    assert body["role"] == "member" and fresh(body) == NOTHING
    assert list(body["tours"]) == TOUR_NAMES
    assert body["tours"]["platform"] == MEMBER_PLATFORM
    # The Users and Owners tabs are admin-only.
    assert body["tours"]["settings"] == ["S-01", "S-02", "S-03", "S-04", "S-07"]


def test_admin_tours_include_admin_steps(admin_client):
    tours = admin_client.get(URL).json()["tours"]
    assert tours["platform"] == ADMIN_PLATFORM
    assert tours["settings"] == ["S-01", "S-02", "S-03", "S-04", "S-05", "S-06", "S-07"]


def test_no_tour_is_too_long(admin_client, ana):
    _, a = ana
    for c in (admin_client, a):
        for steps in c.get(URL).json()["tours"].values():
            assert 1 <= len(steps) <= MAX_STEPS


def test_existing_data_does_not_change_the_tours(ana, admin_client):
    """With data in the database, the tours are the same and nothing comes marked."""
    _, a = ana
    before = a.get(URL).json()
    admin_client.post("/category/", json={"name": "Video"})
    idea = new_idea(a, "Ana idea")
    new_planning(a, idea["id"], checklist_items=[{"description": "Outline"}])
    assert a.get(URL).json() == before


def test_start_next_back_jump_close_and_resume(ana):
    _, a = ana
    body = a.put(URL, json={"welcome_seen": True, "active": True, "current_tour": "platform", "current_step": "P-01"}).json()
    assert fresh(body) == {"welcome_seen": True, "active": True, "current_tour": "platform", "current_step": "P-01"}
    assert a.put(URL, json={"current_step": "P-02"}).json()["current_step"] == "P-02"  # Next
    assert a.put(URL, json={"current_step": "P-01"}).json()["current_step"] == "P-01"  # Back
    assert a.put(URL, json={"current_step": "P-08"}).json()["current_step"] == "P-08"  # jump to any step
    body = a.put(URL, json={"active": False}).json()  # Close: remembers where it stopped
    assert body["active"] is False and body["current_tour"] == "platform" and body["current_step"] == "P-08"
    assert a.put(URL, json={"active": True}).json()["current_step"] == "P-08"  # Resume


def test_switch_to_an_area_tour(ana):
    _, a = ana
    a.put(URL, json={"active": True, "current_tour": "platform", "current_step": "P-05"})
    body = a.put(URL, json={"active": True, "current_tour": "ideas", "current_step": "I-01"}).json()
    assert body["current_tour"] == "ideas" and body["current_step"] == "I-01"
    # Switching tour without saying the step starts from the first one.
    body = a.put(URL, json={"current_tour": "cycles"}).json()
    assert body["current_tour"] == "cycles" and body["current_step"] is None


def test_finish_clears_the_tour(ana):
    _, a = ana
    a.put(URL, json={"welcome_seen": True, "active": True, "current_tour": "dashboard", "current_step": "D-06"})
    body = a.put(URL, json={"active": False, "current_tour": None, "current_step": None}).json()
    assert fresh(body) == {"welcome_seen": True, "active": False, "current_tour": None, "current_step": None}


def test_skip_for_now_only_marks_welcome(ana):
    _, a = ana
    body = a.put(URL, json={"welcome_seen": True}).json()
    assert fresh(body) == {**NOTHING, "welcome_seen": True}
    # welcome_seen can't be "unseen".
    assert a.put(URL, json={"welcome_seen": False}).json()["welcome_seen"] is True


def test_active_without_a_tour_is_not_active(ana):
    _, a = ana
    assert a.put(URL, json={"active": True}).json()["active"] is False


def test_put_validation(ana):
    _, a = ana
    assert a.put(URL, json={"current_tour": "nope"}).status_code == 422
    # Step without a tour, step from another tour, admin-only step.
    assert a.put(URL, json={"current_step": "P-01"}).status_code == 422
    assert a.put(URL, json={"current_tour": "ideas", "current_step": "P-01"}).status_code == 422
    assert a.put(URL, json={"current_tour": "platform", "current_step": "P-03"}).status_code == 422
    assert a.put(URL, json={"current_tour": "settings", "current_step": "S-05"}).status_code == 422
    assert a.put(URL, json={"unknown": 1}).status_code == 422
    assert a.put(URL, json={"active": "maybe"}).status_code == 422
    # None of this was saved.
    assert fresh(a.get(URL).json()) == NOTHING


def test_step_kept_when_promoted(admin_client, ana):
    user, a = ana
    a.put(URL, json={"active": True, "current_tour": "ideas", "current_step": "I-03"})
    assert admin_client.put(f"/users/{user['id']}", json={"role": "admin"}).status_code == 200
    # I-03 exists for admins too: it continues from where it was.
    assert a.get(URL).json()["current_step"] == "I-03"


def test_admin_only_step_is_dropped_when_demoted(admin_client, ana):
    user, a = ana
    admin_client.put(f"/users/{user['id']}", json={"role": "admin"})
    a.put(URL, json={"active": True, "current_tour": "settings", "current_step": "S-05"})
    admin_client.put(f"/users/{user['id']}", json={"role": "member"})
    body = a.get(URL).json()
    assert body["current_tour"] == "settings" and body["current_step"] is None


def test_requires_session_and_csrf(anon_client, ana):
    assert anon_client.get(URL).status_code == 401
    _, a = ana
    r = a.put(URL, json={"active": True}, headers={"Origin": "https://evil.example"})
    assert r.status_code == 403


def test_each_account_sees_only_its_own_progress(ana, bruno):
    (_, a), (_, b) = ana, bruno
    a.put(URL, json={"welcome_seen": True, "active": True, "current_tour": "planning", "current_step": "L-02"})
    assert fresh(b.get(URL).json()) == NOTHING


def test_progress_is_deleted_with_the_account(admin_client, make_client, db_session):
    user, c = make_member(admin_client, make_client, "ana@example.test", "Ana Souza")
    c.put(URL, json={"active": True, "current_tour": "platform"})
    assert db_session.query(UserOnboarding).filter(UserOnboarding.user_id == user["id"]).count() == 1
    assert admin_client.delete(f"/users/{user['id']}").status_code == 204
    db_session.expire_all()
    assert db_session.query(UserOnboarding).filter(UserOnboarding.user_id == user["id"]).count() == 0


def test_two_tabs_creating_the_row_at_the_same_time(ana):
    """First write coming from two tabs at the same time: neither fails (RT-14)."""
    _, a = ana
    cookie = a.cookies.get("boi_session")
    clients = [new_client() for _ in range(2)]
    for c in clients:
        c.__enter__()
        c.cookies.set("boi_session", cookie)
    barrier = threading.Barrier(2)
    results = [None, None]

    def worker(i, payload):
        barrier.wait()
        results[i] = clients[i].put(URL, json=payload).status_code

    threads = [
        threading.Thread(target=worker, args=(0, {"welcome_seen": True})),
        threading.Thread(target=worker, args=(1, {"current_tour": "ideas", "current_step": "I-02"})),
    ]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=60)
    for c in clients:
        c.__exit__(None, None, None)
    assert results == [200, 200]
    body = a.get(URL).json()
    assert body["welcome_seen"] is True and body["current_tour"] == "ideas" and body["current_step"] == "I-02"
