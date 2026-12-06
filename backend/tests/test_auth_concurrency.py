"""Login, phase 1A: "at the same time" criteria (US-08, US-11, US-13) with truly
simultaneous requests (threads + barrier, each with its own connection)."""
import threading

from fastapi import HTTPException

from conftest import ADMIN_EMAIL, ADMIN_PASSWORD, new_client
from database.connection import SessionLocal
from models.user import AppUser
from services import auth_service as auth
from services import user_service

from test_auth import MEMBER_EMAIL, OTHER_PASSWORD, member, token_from  # noqa: F401


def run_together(funcs):
    barrier = threading.Barrier(len(funcs))
    results = [None] * len(funcs)

    def worker(i, f):
        barrier.wait()
        try:
            results[i] = f()
        except Exception as e:  # noqa: BLE001
            results[i] = e

    threads = [threading.Thread(target=worker, args=(i, f)) for i, f in enumerate(funcs)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=60)
    return results


def open_clients(n):
    clients = [new_client() for _ in range(n)]
    for c in clients:
        c.__enter__()
    return clients


def close_clients(clients):
    for c in clients:
        c.__exit__(None, None, None)


def test_parallel_logins_cannot_bypass_lockout(member):
    clients = open_clients(10)
    try:
        results = run_together([
            (lambda c=c: c.post("/auth/login", json={"email": MEMBER_EMAIL, "password": "Wrong-Password-000"}))
            for c in clients
        ])
    finally:
        close_clients(clients)
    details = [r.json()["detail"] for r in results]
    # Only 5 passwords actually get checked; the others already hit the lockout.
    assert details.count("Incorrect email or password.") == 5
    assert details.count(auth.MSG_LOCKED) == 5


def test_same_token_submitted_twice_at_the_same_time(admin_client, member):
    member_data, _ = member
    token = token_from(admin_client.post(f"/users/{member_data['id']}/reset-link").json()["link"])
    a, b = open_clients(2)
    try:
        results = run_together([
            lambda: a.post("/auth/reset-password", json={"token": token, "password": OTHER_PASSWORD}),
            lambda: b.post("/auth/reset-password", json={"token": token, "password": "Totally-Other-Pass-99"}),
        ])
    finally:
        close_clients([a, b])
    assert sorted(r.status_code for r in results) == [200, 400]


def test_two_admins_demoting_each_other_at_the_same_time(admin_client, admin_user, member):
    """A and B are the only admins; A demotes B and B demotes A at the same instant:
    one action wins, the other gets the last-admin lock."""
    member_data, _ = member
    admin_client.put(f"/users/{member_data['id']}", json={"role": "admin"})

    def demote(actor_id, target_id):
        db = SessionLocal()
        try:
            actor = db.get(AppUser, actor_id)
            assert actor.role == "admin"
            user_service.admin_update_user(db, actor, target_id, None, None, "member", None, auth.RequestMeta())
            return "ok"
        except HTTPException as e:
            db.rollback()
            return e.detail
        finally:
            db.close()

    for _ in range(3):  # repeat so it doesn't depend on who arrives first
        results = run_together([
            lambda: demote(admin_user.id, member_data["id"]),
            lambda: demote(member_data["id"], admin_user.id),
        ])
        assert sorted(results) == sorted(["ok", user_service.MSG_LAST_ADMIN])
        with SessionLocal() as db:
            admins = db.query(AppUser).filter(AppUser.role == "admin").all()
            assert len(admins) == 1
            # Give the role back to whoever lost, for the next round.
            loser = member_data["id"] if admins[0].id == admin_user.id else admin_user.id
            db.get(AppUser, loser).role = "admin"
            db.commit()


def test_double_click_create_reset_link(admin_client, member):
    member_data, _ = member
    a, b = open_clients(2)
    for c in (a, b):
        c.post("/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    try:
        results = run_together([
            lambda: a.post(f"/users/{member_data['id']}/reset-link"),
            lambda: b.post(f"/users/{member_data['id']}/reset-link"),
        ])
    finally:
        close_clients([a, b])
    assert [r.status_code for r in results] == [200, 200]
    checker = open_clients(1)[0]
    try:
        valid = [
            r for r in results
            if checker.post("/auth/token/check",
                            json={"token": token_from(r.json()["link"]), "purpose": "reset"}).status_code == 200
        ]
    finally:
        close_clients([checker])
    assert len(valid) == 1  # only the last generated link is valid
