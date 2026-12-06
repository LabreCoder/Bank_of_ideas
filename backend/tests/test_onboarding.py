"""Guided tours: progress, mode and completion per account.

docs/tours-and-help/04-plan-and-execution.md §9 and 05-upgrade-analysis-plan-and-execution.md Part 2.
The catalog (which tours and steps exist, and for which role) lives in the frontend (U-1):
the backend stores progress and checks only the format of the ids.
"""
import threading

from models.onboarding import UserOnboarding, UserTourCompletion
from conftest import new_client

from test_visibility import ana, bruno, make_member, new_idea, new_planning  # noqa: F401

URL = "/auth/me/onboarding"
DONE = "/auth/me/onboarding/complete"


def fresh(body):
    return {k: body[k] for k in ("welcome_seen", "active", "current_tour", "current_step", "mode", "completed")}


NOTHING = {
    "welcome_seen": False,
    "active": False,
    "current_tour": None,
    "current_step": None,
    "mode": "read",
    "completed": {},
}


def test_new_member_starts_with_nothing(ana):
    _, a = ana
    body = a.get(URL).json()
    assert body["role"] == "member" and fresh(body) == NOTHING
    # The catalog is no longer sent by the backend.
    assert "tours" not in body


def test_existing_data_does_not_change_the_progress(ana, admin_client):
    """With data in the database, nothing comes marked."""
    _, a = ana
    before = a.get(URL).json()
    admin_client.post("/category/", json={"name": "Video"})
    idea = new_idea(a, "Ana idea")
    new_planning(a, idea["id"], checklist_items=[{"description": "Outline"}])
    assert a.get(URL).json() == before


def test_start_next_back_jump_close_and_resume(ana):
    _, a = ana
    body = a.put(URL, json={"welcome_seen": True, "active": True, "current_tour": "platform", "current_step": "P-01"}).json()
    assert fresh(body) == {**NOTHING, "welcome_seen": True, "active": True, "current_tour": "platform", "current_step": "P-01"}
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


def test_clearing_the_tour_closes_it(ana):
    _, a = ana
    a.put(URL, json={"welcome_seen": True, "active": True, "current_tour": "dashboard", "current_step": "D-06"})
    body = a.put(URL, json={"current_tour": None}).json()
    assert fresh(body) == {**NOTHING, "welcome_seen": True}


def test_skip_for_now_only_marks_welcome(ana):
    _, a = ana
    body = a.put(URL, json={"welcome_seen": True}).json()
    assert fresh(body) == {**NOTHING, "welcome_seen": True}
    # welcome_seen can't be "unseen".
    assert a.put(URL, json={"welcome_seen": False}).json()["welcome_seen"] is True


def test_active_without_a_tour_is_not_stored(ana, db_session):
    """Before, {"active": true} with no tour was stored and resurfaced later (B-9)."""
    user, a = ana
    assert a.put(URL, json={"active": True}).json()["active"] is False
    row = db_session.get(UserOnboarding, user["id"])
    assert row.active is False
    # Choosing a tour later doesn't open it by surprise.
    assert a.put(URL, json={"current_tour": "ideas"}).json()["active"] is False


def test_mode_read_or_practice(ana):
    _, a = ana
    assert a.put(URL, json={"mode": "practice"}).json()["mode"] == "practice"
    assert a.put(URL, json={"current_tour": "ideas", "active": True}).json()["mode"] == "practice"
    assert a.put(URL, json={"mode": "read"}).json()["mode"] == "read"
    assert a.put(URL, json={"mode": "watch"}).status_code == 422


def test_put_validation_is_about_format(ana):
    """Any well-formed id is accepted (the frontend owns the catalog); malformed ones are 422, not 500."""
    _, a = ana
    assert a.put(URL, json={"current_tour": "new-area", "current_step": "N-01"}).status_code == 200
    a.put(URL, json={"current_tour": None})
    for bad in (
        {"current_tour": "Ideas"},
        {"current_tour": "a" * 17},  # longer than the column (B-8)
        {"current_tour": "ideas", "current_step": "I-1"},
        {"current_tour": "ideas", "current_step": "IDEAS-001"},
        {"unknown": 1},
        {"active": "maybe"},
    ):
        assert a.put(URL, json=bad).status_code == 422, bad
    # None of this was saved.
    assert fresh(a.get(URL).json()) == NOTHING


def test_step_without_a_tour_is_dropped(ana):
    _, a = ana
    body = a.put(URL, json={"current_step": "P-01"}).json()
    assert body["current_tour"] is None and body["current_step"] is None


def test_complete_records_the_version_and_closes_the_tour(ana):
    _, a = ana
    a.put(URL, json={"active": True, "current_tour": "ideas", "current_step": "I-07"})
    body = a.post(DONE, json={"tour": "ideas", "version": 1}).json()
    assert body["completed"] == {"ideas": 1}
    assert body["active"] is False and body["current_tour"] is None and body["current_step"] is None


def test_complete_again_updates_the_version(ana):
    _, a = ana
    a.post(DONE, json={"tour": "ideas", "version": 1})
    a.post(DONE, json={"tour": "platform", "version": 3})
    body = a.post(DONE, json={"tour": "ideas", "version": 2}).json()
    assert body["completed"] == {"ideas": 2, "platform": 3}


def test_completing_another_tour_keeps_the_paused_one(ana):
    _, a = ana
    a.put(URL, json={"active": False, "current_tour": "planning", "current_step": "L-03"})
    body = a.post(DONE, json={"tour": "ideas", "version": 1}).json()
    assert body["current_tour"] == "planning" and body["current_step"] == "L-03"


def test_complete_validation(ana):
    _, a = ana
    for bad in (
        {"tour": "ideas"},
        {"tour": "ideas", "version": 0},
        {"tour": "Bad Tour", "version": 1},
        {"tour": "ideas", "version": 1, "extra": True},
    ):
        assert a.post(DONE, json=bad).status_code == 422, bad
    assert a.get(URL).json()["completed"] == {}


def test_requires_session_and_csrf(anon_client, ana):
    assert anon_client.get(URL).status_code == 401
    assert anon_client.post(DONE, json={"tour": "ideas", "version": 1}).status_code in (401, 403)
    _, a = ana
    r = a.put(URL, json={"active": True}, headers={"Origin": "https://evil.example"})
    assert r.status_code == 403
    r = a.post(DONE, json={"tour": "ideas", "version": 1}, headers={"Origin": "https://evil.example"})
    assert r.status_code == 403


def test_each_account_sees_only_its_own_progress(ana, bruno):
    (_, a), (_, b) = ana, bruno
    a.put(URL, json={"welcome_seen": True, "active": True, "current_tour": "planning", "current_step": "L-02"})
    a.post(DONE, json={"tour": "ideas", "version": 1})
    assert fresh(b.get(URL).json()) == NOTHING


def test_progress_is_deleted_with_the_account(admin_client, make_client, db_session):
    user, c = make_member(admin_client, make_client, "ana@example.test", "Ana Souza")
    c.put(URL, json={"active": True, "current_tour": "platform"})
    c.post(DONE, json={"tour": "ideas", "version": 1})
    assert db_session.query(UserOnboarding).filter(UserOnboarding.user_id == user["id"]).count() == 1
    assert db_session.query(UserTourCompletion).filter(UserTourCompletion.user_id == user["id"]).count() == 1
    assert admin_client.delete(f"/users/{user['id']}").status_code == 204
    db_session.expire_all()
    assert db_session.query(UserOnboarding).filter(UserOnboarding.user_id == user["id"]).count() == 0
    assert db_session.query(UserTourCompletion).filter(UserTourCompletion.user_id == user["id"]).count() == 0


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
