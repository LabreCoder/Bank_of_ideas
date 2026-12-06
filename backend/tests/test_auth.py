"""Login, phase 1A: acceptance criteria from docs/accounts-and-login/01-use-case-specification.md (US-01..US-13, US-17, US-19, US-21)."""
from datetime import timedelta

import pytest
from fastapi import HTTPException

from conftest import ADMIN_EMAIL, ADMIN_PASSWORD, AUTH_HEADERS
from models.idea import Idea
from models.owner import Owner
from models.user import AppUser, AuthEvent, AuthToken, LoginAttempt, UserSession
from services import auth_service as auth
from services import user_service

MEMBER_EMAIL = "ana@example.test"
MEMBER_PASSWORD = "Velvet-Orbit-Canyon-77"
OTHER_PASSWORD = "River-Stone-Maple-19"


def token_from(link: str) -> str:
    assert "#token=" in link
    return link.split("#token=", 1)[1]


def invite(admin_client, email=MEMBER_EMAIL, name="Ana Souza", role="member"):
    r = admin_client.post("/users/", json={"email": email, "owner_name": name, "role": role})
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture
def member(admin_client, make_client):
    """Ana, invited and with the invite accepted. Returns (account data, signed-in client)."""
    data = invite(admin_client)
    c = make_client()
    r = c.post("/auth/accept-invite", json={"token": token_from(data["link"]), "password": MEMBER_PASSWORD})
    assert r.status_code == 200, r.text
    return data["user"], c


def login(client, email, password, remember=False):
    return client.post("/auth/login", json={"email": email, "password": password, "remember": remember})


# ------------------------------------------------------------------ US-01

def test_status_and_create_admin(anon_client, db_session):
    client = anon_client
    assert client.get("/auth/status").json() == {"admin_exists": False}
    user_service.create_admin(db_session, email=ADMIN_EMAIL, password=ADMIN_PASSWORD, name="Root Person")
    assert client.get("/auth/status").json() == {"admin_exists": True}
    ev = db_session.query(AuthEvent).filter(AuthEvent.event == "admin_created").one()
    assert ev.actor_kind == "cli"


def test_create_admin_rejects_weak_password_and_duplicate_email(db_session, admin_user):
    with pytest.raises(HTTPException) as e:
        user_service.create_admin(db_session, email="x@example.test", password="short", name="X Y")
    assert e.value.detail == "Use at least 12 characters."
    with pytest.raises(HTTPException) as e:
        user_service.create_admin(db_session, email=" ADMIN@example.test ", password=OTHER_PASSWORD, name="X Y")
    assert e.value.detail == "An account with this email already exists."


def test_create_admin_links_existing_owner(db_session):
    owner = Owner(name="Bruno Lima")
    db_session.add(owner)
    db_session.commit()
    assert [o.id for o in user_service.owners_without_account(db_session)] == [owner.id]
    user = user_service.create_admin(db_session, email="bruno@example.test", password=OTHER_PASSWORD, owner_id=owner.id)
    assert user.owner_id == owner.id
    assert user_service.owners_without_account(db_session) == []


# ------------------------------------------------------------------ US-04 / US-05

def test_login_me_and_cookie_flags(make_client, admin_user):
    c = make_client()
    r = login(c, "  Admin@Example.test ", ADMIN_PASSWORD)
    assert r.status_code == 200, r.text
    assert r.json()["user"]["email"] == ADMIN_EMAIL
    cookie = r.headers["set-cookie"]
    assert "boi_session=" in cookie and "HttpOnly" in cookie and "SameSite=lax" in cookie
    assert "Max-Age" not in cookie  # without "Keep me signed in" = session cookie
    me = c.get("/auth/me")
    assert me.status_code == 200 and me.json()["role"] == "admin" and me.json()["name"] == "Root Person"
    assert "password_hash" not in me.text


def test_remember_me_sets_persistent_cookie(make_client, admin_user):
    r = login(make_client(), ADMIN_EMAIL, ADMIN_PASSWORD, remember=True)
    assert "Max-Age=2592000" in r.headers["set-cookie"]


def test_wrong_password_and_unknown_email_look_the_same(make_client, admin_user):
    c = make_client()
    a = login(c, ADMIN_EMAIL, "Wrong-Password-000")
    b = login(c, "nobody@example.test", "Wrong-Password-000")
    assert a.status_code == b.status_code == 401
    assert a.json() == b.json() == {"detail": "Incorrect email or password."}


def test_password_is_not_trimmed(make_client, admin_user):
    assert login(make_client(), ADMIN_EMAIL, f" {ADMIN_PASSWORD} ").status_code == 401


def test_me_requires_session(make_client):
    assert make_client().get("/auth/me").status_code == 401


def _age_session(db, *, last_seen=None, created=None):
    s = db.query(UserSession).order_by(UserSession.id.desc()).first()
    now = auth.utcnow()
    if last_seen is not None:
        s.last_seen_at = now - last_seen
    if created is not None:
        s.created_at = now - created
        s.expires_at = s.created_at + (timedelta(days=30) if s.persistent else timedelta(hours=24))
    db.commit()


def test_session_idle_and_absolute_limits(make_client, admin_user, db_session):
    c = make_client()
    login(c, ADMIN_EMAIL, ADMIN_PASSWORD)
    _age_session(db_session, last_seen=timedelta(hours=11))
    assert c.get("/auth/me").status_code == 200
    _age_session(db_session, last_seen=timedelta(hours=13))
    assert c.get("/auth/me").status_code == 401

    c2 = make_client()
    login(c2, ADMIN_EMAIL, ADMIN_PASSWORD)
    _age_session(db_session, created=timedelta(hours=25), last_seen=timedelta(minutes=1))
    assert c2.get("/auth/me").status_code == 401


def test_persistent_session_limits(make_client, admin_user, db_session):
    c = make_client()
    login(c, ADMIN_EMAIL, ADMIN_PASSWORD, remember=True)
    _age_session(db_session, last_seen=timedelta(days=6))
    assert c.get("/auth/me").status_code == 200
    _age_session(db_session, last_seen=timedelta(days=8))
    assert c.get("/auth/me").status_code == 401

    c2 = make_client()
    login(c2, ADMIN_EMAIL, ADMIN_PASSWORD, remember=True)
    _age_session(db_session, created=timedelta(days=31), last_seen=timedelta(minutes=1))
    assert c2.get("/auth/me").status_code == 401


# ------------------------------------------------------------------ US-06

def test_logout_invalidates_old_cookie(make_client, admin_user):
    c = make_client()
    login(c, ADMIN_EMAIL, ADMIN_PASSWORD)
    old = c.cookies.get("boi_session")
    assert c.post("/auth/logout").status_code == 204
    c.cookies.set("boi_session", old)
    assert c.get("/auth/me").status_code == 401
    # Signing out again, with an already invalid session, is still 204.
    assert c.post("/auth/logout").status_code == 204


def test_logout_all_devices(make_client, admin_user):
    a, b = make_client(), make_client()
    login(a, ADMIN_EMAIL, ADMIN_PASSWORD)
    login(b, ADMIN_EMAIL, ADMIN_PASSWORD)
    assert a.post("/auth/logout-all").status_code == 204
    assert b.get("/auth/me").status_code == 401


# ------------------------------------------------------------------ US-21 (CSRF)

def test_csrf_rules_on_auth_routes(anon_client, admin_user):
    client = anon_client
    body = {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
    assert client.post("/auth/login", json=body).status_code == 403
    assert client.post("/auth/login", json=body, headers={"X-Requested-With": "BankOfIdeas"}).status_code == 403
    assert client.post("/auth/login", json=body,
                       headers={"Origin": "https://evil.example", "X-Requested-With": "BankOfIdeas"}).status_code == 403
    assert client.post("/auth/login", json=body, headers={"Origin": "http://localhost:5173"}).status_code == 403
    ok = client.post("/auth/login", json=body,
                     headers={"Referer": "http://localhost:5173/login", "X-Requested-With": "BankOfIdeas"})
    assert ok.status_code == 200


def test_auth_responses_are_not_cached(anon_client):
    assert anon_client.get("/auth/status").headers["cache-control"] == "no-store"


# ------------------------------------------------------------------ US-02 / US-03

def test_invite_and_accept(admin_client, make_client, db_session):
    data = invite(admin_client)
    assert data["user"]["status"] == "Invited" and data["user"]["name"] == "Ana Souza"
    token = token_from(data["link"])
    assert data["link"].startswith("http://localhost:5173/accept-invite#token=")

    visitor = make_client()
    for _ in range(2):  # check never consumes
        r = visitor.post("/auth/token/check", json={"token": token, "purpose": "invite"})
        assert r.status_code == 200 and r.json() == {"email": MEMBER_EMAIL, "name": "Ana Souza"}

    r = visitor.post("/auth/accept-invite", json={"token": token, "password": MEMBER_PASSWORD, "name": "Ana S."})
    assert r.status_code == 200, r.text
    assert visitor.get("/auth/me").json()["name"] == "Ana S."

    again = make_client().post("/auth/accept-invite", json={"token": token, "password": OTHER_PASSWORD})
    assert again.status_code == 400
    assert again.json()["detail"] == "This invitation link is no longer valid. Ask an admin for a new one."
    assert login(make_client(), MEMBER_EMAIL, MEMBER_PASSWORD).status_code == 200


def test_invited_account_cannot_sign_in_and_invite_expires(admin_client, make_client, db_session):
    data = invite(admin_client)
    assert login(make_client(), MEMBER_EMAIL, "anything-goes-here").json()["detail"] == "Incorrect email or password."
    tok = db_session.query(AuthToken).filter(AuthToken.user_id == data["user"]["id"]).one()
    tok.expires_at = auth.utcnow() - timedelta(minutes=1)
    db_session.commit()
    users = {u["email"]: u for u in admin_client.get("/users/").json()}
    assert users[MEMBER_EMAIL]["status"] == "Invitation expired"
    # A new link invalidates the previous one and goes back to "Invited".
    link = admin_client.post(f"/users/{data['user']['id']}/invite-link").json()["link"]
    assert make_client().post("/auth/token/check", json={"token": token_from(link), "purpose": "invite"}).status_code == 200
    # An account that is only invited has no reset link.
    r = admin_client.post(f"/users/{data['user']['id']}/reset-link")
    assert r.status_code == 409 and "hasn't accepted the invitation" in r.json()["detail"]


def test_accept_invite_ends_other_session_in_browser(admin_client, make_client):
    data = invite(admin_client)
    browser = make_client()
    login(browser, ADMIN_EMAIL, ADMIN_PASSWORD)
    old = browser.cookies.get("boi_session")
    r = browser.post("/auth/accept-invite", json={"token": token_from(data["link"]), "password": MEMBER_PASSWORD})
    assert r.status_code == 200
    assert browser.get("/auth/me").json()["email"] == MEMBER_EMAIL
    browser.cookies.set("boi_session", old)
    assert browser.get("/auth/me").status_code == 401


def test_invite_errors_and_member_forbidden(admin_client, member, db_session):
    member_data, member_client = member
    r = admin_client.post("/users/", json={"email": MEMBER_EMAIL, "owner_name": "Dup"})
    assert r.status_code == 409 and r.json()["detail"] == "An account with this email already exists."
    admin_client.post(f"/users/{member_data['id']}/deactivate")
    r = admin_client.post("/users/", json={"email": MEMBER_EMAIL, "owner_name": "Dup"})
    assert r.json()["detail"] == "This email belongs to a deactivated account. Reactivate it instead."
    assert admin_client.post("/users/", json={"email": "not-an-email", "owner_name": "X"}).status_code == 422
    # A member neither invites nor lists accounts.
    admin_client.post(f"/users/{member_data['id']}/reactivate")
    # Deactivating dropped the session; once reactivated, Ana signs in again.
    assert member_client.get("/auth/me").status_code == 401
    assert login(member_client, MEMBER_EMAIL, MEMBER_PASSWORD).status_code == 200
    assert member_client.get("/users/").status_code == 403
    before = db_session.query(AppUser).count()
    assert member_client.post("/users/", json={"email": "x@example.test", "owner_name": "X"}).status_code == 403
    assert db_session.query(AppUser).count() == before


def test_invite_with_existing_owner_without_account(admin_client, db_session):
    owner = Owner(name="Carla Dias")
    db_session.add(owner)
    db_session.commit()
    r = admin_client.post("/users/", json={"email": "carla@example.test", "owner_id": owner.id})
    assert r.status_code == 201 and r.json()["user"]["owner_id"] == owner.id
    r = admin_client.post("/users/", json={"email": "other@example.test", "owner_id": owner.id})
    assert r.status_code == 409 and r.json()["detail"] == "This owner is already linked to another account."


# ------------------------------------------------------------------ US-08 / UC-13

def test_admin_reset_link_flow_and_notice(admin_client, member, make_client, db_session):
    member_data, member_client = member
    link = admin_client.post(f"/users/{member_data['id']}/reset-link").json()["link"]
    assert link.startswith("http://localhost:5173/reset-password#token=")
    token = token_from(link)
    visitor = make_client()
    for _ in range(2):
        assert visitor.post("/auth/token/check", json={"token": token, "purpose": "reset"}).status_code == 200
    # A reset token doesn't work as an invite.
    assert visitor.post("/auth/token/check", json={"token": token, "purpose": "invite"}).status_code == 400

    r = visitor.post("/auth/reset-password", json={"token": token, "password": OTHER_PASSWORD})
    assert r.status_code == 200 and r.json()["notices"] == ["Your password was changed."]
    assert member_client.get("/auth/me").status_code == 401  # old sessions are dropped
    assert visitor.get("/auth/me").status_code == 200

    again = make_client().post("/auth/reset-password", json={"token": token, "password": MEMBER_PASSWORD})
    assert again.json()["detail"] == "This reset link is no longer valid. Ask an admin for a new one."

    # Account notice only once, on the next login (D-12).
    first = login(make_client(), MEMBER_EMAIL, OTHER_PASSWORD).json()["notices"]
    assert len(first) == 1 and first[0].startswith("Your password was reset by an admin on ")
    assert login(make_client(), MEMBER_EMAIL, OTHER_PASSWORD).json()["notices"] == []


def test_reset_link_expires_and_token_is_single_use_in_db(admin_client, member, db_session):
    member_data, _ = member
    token = token_from(admin_client.post(f"/users/{member_data['id']}/reset-link").json()["link"])
    assert auth.consume_token(db_session, token, "reset") is not None
    db_session.commit()
    assert auth.consume_token(db_session, token, "reset") is None

    token2 = token_from(admin_client.post(f"/users/{member_data['id']}/reset-link").json()["link"])
    t = db_session.query(AuthToken).filter(AuthToken.used_at.is_(None)).one()
    t.expires_at = auth.utcnow() - timedelta(seconds=1)
    db_session.commit()
    assert auth.find_valid_token(db_session, token2, "reset") is None


def test_new_reset_link_invalidates_previous(admin_client, member, make_client):
    member_data, _ = member
    first = token_from(admin_client.post(f"/users/{member_data['id']}/reset-link").json()["link"])
    admin_client.post(f"/users/{member_data['id']}/reset-link")
    assert make_client().post("/auth/token/check", json={"token": first, "purpose": "reset"}).status_code == 400


def test_cli_reset_link_is_one_hour(member, db_session):
    member_data, _ = member
    user = db_session.get(AppUser, member_data["id"])
    user_service.new_reset_link(db_session, user, actor=None, meta=auth.CLI)
    tok = db_session.query(AuthToken).filter(AuthToken.purpose == "reset").one()
    assert tok.created_by_user_id is None
    assert timedelta(minutes=59) < tok.expires_at - tok.created_at <= timedelta(hours=1, seconds=5)


# ------------------------------------------------------------------ US-09

def test_change_password(member, make_client, admin_client):
    member_data, c = member
    other_device = make_client()
    login(other_device, MEMBER_EMAIL, MEMBER_PASSWORD)
    pending = token_from(admin_client.post(f"/users/{member_data['id']}/reset-link").json()["link"])

    r = c.post("/auth/me/password", json={"current_password": "Wrong-Password-000", "new_password": OTHER_PASSWORD})
    assert r.status_code == 400 and r.json()["detail"] == "Current password is incorrect."
    r = c.post("/auth/me/password", json={"current_password": MEMBER_PASSWORD, "new_password": MEMBER_PASSWORD})
    assert r.json()["detail"] == "Choose a password different from the current one."
    r = c.post("/auth/me/password", json={"current_password": MEMBER_PASSWORD, "new_password": OTHER_PASSWORD,
                                          "confirm_password": "something-else-1"})
    assert r.json()["detail"] == "Passwords don't match."

    r = c.post("/auth/me/password", json={"current_password": MEMBER_PASSWORD, "new_password": OTHER_PASSWORD})
    assert r.status_code == 204
    assert c.get("/auth/me").status_code == 200
    assert other_device.get("/auth/me").status_code == 401
    assert make_client().post("/auth/token/check", json={"token": pending, "purpose": "reset"}).status_code == 400


def test_wrong_current_password_counts_toward_lockout(member, make_client):
    _, c = member
    for _ in range(5):
        c.post("/auth/me/password", json={"current_password": "Wrong-Password-000", "new_password": OTHER_PASSWORD})
    r = login(make_client(), MEMBER_EMAIL, MEMBER_PASSWORD)
    assert r.status_code == 401 and "Too many failed attempts" in r.json()["detail"]


# ------------------------------------------------------------------ SEC-02

@pytest.mark.parametrize(
    "password,message",
    [
        ("short-pass", "Use at least 12 characters."),
        ("x" * 129, "Use at most 128 characters."),
        ("password1234", "This password is too common. Choose another one."),
        ("aaaaaaaaaaaaaa", "This password is too common. Choose another one."),
        ("My-bankofideas-pass", "This password is too common. Choose another one."),
        ("souza-likes-pears", "Don't use your name or email in the password."),
        ("ana@example.test-x", "Don't use your name or email in the password."),
    ],
)
def test_password_policy(admin_client, make_client, password, message):
    data = invite(admin_client)
    r = make_client().post("/auth/accept-invite", json={"token": token_from(data["link"]), "password": password})
    assert r.status_code == 422 and r.json()["detail"] == message


def test_password_unicode_is_normalized(admin_client, make_client):
    data = invite(admin_client, email="bia@example.test", name="Bia Reis")
    # "ﬁ" (ligature) becomes "fi" in NFKC: typing it one way or the other is the same.
    c = make_client()
    assert c.post("/auth/accept-invite", json={"token": token_from(data["link"]),
                                              "password": "Blue-ﬁnch-Harbor-55"}).status_code == 200
    assert login(make_client(), "bia@example.test", "Blue-finch-Harbor-55").status_code == 200


# ------------------------------------------------------------------ US-13 (UC-14)

def test_lockout_after_five_failures_and_unlock(admin_client, member, make_client, db_session):
    member_data, _ = member
    c = make_client()
    for _ in range(5):
        assert login(c, MEMBER_EMAIL, "Wrong-Password-000").status_code == 401
    r = login(c, MEMBER_EMAIL, MEMBER_PASSWORD)
    assert r.json()["detail"] == auth.MSG_LOCKED
    users = {u["email"]: u for u in admin_client.get("/users/").json()}
    assert users[MEMBER_EMAIL]["status"] == "Locked"
    assert db_session.query(AuthEvent).filter(AuthEvent.event == "lockout").count() >= 1

    assert admin_client.post(f"/users/{member_data['id']}/unlock").json()["status"] == "Active"
    assert login(c, MEMBER_EMAIL, MEMBER_PASSWORD).status_code == 200


def test_lockout_also_for_unknown_email_and_cli_unlock(make_client, db_session):
    c = make_client()
    for _ in range(5):
        login(c, "ghost@example.test", "Wrong-Password-000")
    assert login(c, "ghost@example.test", "Wrong-Password-000").json()["detail"] == auth.MSG_LOCKED
    user_service.unlock(db_session, None, "ghost@example.test", actor=None, meta=auth.CLI)
    assert login(c, "ghost@example.test", "Wrong-Password-000").json()["detail"] == "Incorrect email or password."


def test_lockout_ends_after_fifteen_minutes(make_client, member, db_session):
    c = make_client()
    for _ in range(5):
        login(c, MEMBER_EMAIL, "Wrong-Password-000")
    for a in db_session.query(LoginAttempt).all():
        a.at = a.at - timedelta(minutes=16)
    db_session.commit()
    assert login(c, MEMBER_EMAIL, MEMBER_PASSWORD).status_code == 200


def test_attempts_do_not_store_readable_email(make_client):
    login(make_client(), "ghost@example.test", "Wrong-Password-000")
    from database.connection import SessionLocal

    with SessionLocal() as db:
        keys = [a.identifier_key for a in db.query(LoginAttempt).all()]
    assert keys and all("@" not in k and len(k) == 64 for k in keys)


def test_ip_limit_returns_429(make_client, db_session):
    # The TestClient always uses the IP "testclient".
    db_session.add_all([LoginAttempt(identifier_key=None, ip="testclient", success=False) for _ in range(100)])
    db_session.commit()
    r = login(make_client(), "someone@example.test", "Wrong-Password-000")
    assert r.status_code == 429 and r.json()["detail"] == auth.MSG_IP_LIMIT


# ------------------------------------------------------------------ US-10

def test_edit_profile(member, make_client, admin_client):
    member_data, c = member
    r = c.put("/auth/me", json={"name": "Ana Maria"})
    assert r.status_code == 200 and r.json()["name"] == "Ana Maria"
    owners = {o["id"]: o["name"] for o in c.get("/owner/").json()}
    assert owners[member_data["owner_id"]] == "Ana Maria"

    assert c.put("/auth/me", json={"name": "   "}).json()["detail"] == "Name is required."
    assert c.put("/auth/me", json={"email": "new@example.test"}).json()["detail"] == "Current password is incorrect."
    assert c.put("/auth/me", json={"email": ADMIN_EMAIL, "current_password": MEMBER_PASSWORD}).json()["detail"] \
        == "This email is already in use."
    r = c.put("/auth/me", json={"email": "New@Example.test", "current_password": MEMBER_PASSWORD})
    assert r.status_code == 200 and r.json()["email"] == "new@example.test"
    # A change made by the person themselves doesn't create a notice.
    assert login(make_client(), "new@example.test", MEMBER_PASSWORD).json()["notices"] == []


def test_admin_changes_email_notice(admin_client, member, make_client):
    member_data, _ = member
    r = admin_client.put(f"/users/{member_data['id']}", json={"email": "ana.new@example.test"})
    assert r.status_code == 200
    notices = login(make_client(), "ana.new@example.test", MEMBER_PASSWORD).json()["notices"]
    assert len(notices) == 1 and notices[0].startswith("Your email was changed by an admin on ")


# ------------------------------------------------------------------ US-11

def test_admin_cannot_change_own_role_or_deactivate_self(admin_client, admin_user):
    for call in (
        lambda: admin_client.put(f"/users/{admin_user.id}", json={"role": "member"}),
        lambda: admin_client.post(f"/users/{admin_user.id}/deactivate"),
        lambda: admin_client.delete(f"/users/{admin_user.id}"),
        lambda: admin_client.post(f"/users/{admin_user.id}/anonymize"),
    ):
        r = call()
        assert r.status_code == 409 and r.json()["detail"] == user_service.MSG_SELF


def test_role_change_applies_immediately(admin_client, member):
    member_data, c = member
    assert c.get("/users/").status_code == 403
    assert admin_client.put(f"/users/{member_data['id']}", json={"role": "admin"}).json()["role"] == "admin"
    assert c.get("/users/").status_code == 200


def test_admin_cannot_change_own_email_through_users(admin_client, admin_user):
    r = admin_client.put(f"/users/{admin_user.id}", json={"email": "root2@example.test"})
    assert r.status_code == 409 and r.json()["detail"] == user_service.MSG_OWN_EMAIL
    # Own name is allowed (doesn't require the password).
    assert admin_client.put(f"/users/{admin_user.id}", json={"name": "Root P."}).status_code == 200


# ------------------------------------------------------------------ US-12

def test_deactivate_and_reactivate(admin_client, member, make_client, db_session):
    member_data, c = member
    pending = token_from(admin_client.post(f"/users/{member_data['id']}/reset-link").json()["link"])
    r = admin_client.post(f"/users/{member_data['id']}/deactivate")
    assert r.json()["status"] == "Deactivated"
    assert c.get("/auth/me").status_code == 401
    assert login(make_client(), MEMBER_EMAIL, MEMBER_PASSWORD).json()["detail"] == "Incorrect email or password."
    assert make_client().post("/auth/token/check", json={"token": pending, "purpose": "reset"}).status_code == 400
    assert admin_client.post(f"/users/{member_data['id']}/reactivate").json()["status"] == "Active"
    assert login(make_client(), MEMBER_EMAIL, MEMBER_PASSWORD).status_code == 200


def test_delete_only_without_data(admin_client, member, db_session):
    member_data, _ = member
    db_session.add(Idea(name="Ana's idea", owner_id=member_data["owner_id"]))
    db_session.commit()
    r = admin_client.delete(f"/users/{member_data['id']}")
    assert r.status_code == 409 and r.json()["detail"] == user_service.MSG_HAS_DATA

    other = invite(admin_client, email="temp@example.test", name="Temp Person")["user"]
    assert admin_client.delete(f"/users/{other['id']}").status_code == 204
    assert db_session.get(Owner, other["owner_id"]) is not None  # the owner stays


# ------------------------------------------------------------------ US-19 (UC-20)

def test_anonymize(admin_client, member, make_client, db_session):
    member_data, _ = member
    db_session.add(Idea(name="Kept idea", owner_id=member_data["owner_id"]))
    db_session.commit()
    assert admin_client.post(f"/users/{member_data['id']}/anonymize").status_code == 204

    db_session.expire_all()
    assert db_session.get(AppUser, member_data["id"]) is None
    owner = db_session.get(Owner, member_data["owner_id"])
    assert owner.name == f"Former user #{owner.id}"
    assert db_session.query(Idea).filter(Idea.name == "Kept idea").count() == 1
    assert login(make_client(), MEMBER_EMAIL, MEMBER_PASSWORD).status_code == 401
    leftovers = db_session.query(AuthEvent).filter(AuthEvent.event.in_(["invite_accepted", "login_success"])).all()
    member_events = [e for e in leftovers if e.target_user_id is None]
    assert member_events and all(e.ip is None and e.user_agent is None for e in member_events)


# ------------------------------------------------------------------ US-17

def test_security_log_is_admin_only_and_has_no_secrets(admin_client, member, make_client):
    member_data, c = member
    admin_client.post(f"/users/{member_data['id']}/reset-link")
    r = admin_client.get("/auth-events/")
    assert r.status_code == 200
    events = [e["event"] for e in r.json()]
    assert "reset_link_created" in events and "invite_accepted" in events
    created = next(e for e in r.json() if e["event"] == "reset_link_created")
    assert created["actor"] == ADMIN_EMAIL and created["target"] == MEMBER_EMAIL
    text = r.text.lower()
    assert "token" not in text and "argon2" not in text and MEMBER_PASSWORD.lower() not in text
    assert c.get("/auth-events/").status_code == 403
    assert make_client().get("/auth-events/").status_code == 401


# ------------------------------------------------------------------ phase 1A

def test_data_routes_require_session_since_phase_1b(anon_client):
    for path in ("/ideas/", "/ideas/list", "/planning/", "/planning/plannings", "/cycle/", "/category/",
                 "/owner/", "/owner/owners", "/"):
        assert anon_client.get(path).status_code == 401, path
    assert anon_client.get("/health").status_code == 200
    assert anon_client.get("/auth/status").status_code == 200


def test_cleanup_removes_expired(db_session, make_client, admin_user):
    c = make_client()
    login(c, ADMIN_EMAIL, ADMIN_PASSWORD)
    c.post("/auth/logout")
    counts = auth.cleanup(db_session, force=True)
    assert counts["sessions"] >= 1
    assert db_session.query(UserSession).count() == 0
