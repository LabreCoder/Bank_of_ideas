"""Login, fase 1A: critérios apontados pela revisão de segurança independente."""
import pytest
from fastapi import HTTPException

from models.cycle import Cycle
from models.idea import Idea
from models.owner import Owner
from models.user import AppUser, AuthEvent
from services import auth_service as auth
from services import user_service

from test_auth import MEMBER_EMAIL, MEMBER_PASSWORD, OTHER_PASSWORD, invite, login, member, token_from  # noqa: F401


def test_invited_admin_does_not_count_as_admin(admin_client, admin_user, db_session):
    """Um admin só convidado (sem senha) não segura a trava do último admin."""
    invited = invite(admin_client, email="inv@example.test", name="Invited Admin", role="admin")["user"]
    with pytest.raises(HTTPException) as e:
        user_service._ensure_not_last_admin(db_session, db_session.get(AppUser, admin_user.id))
    assert e.value.detail == user_service.MSG_LAST_ADMIN
    db_session.rollback()
    assert admin_client.put(f"/users/{invited['id']}", json={"role": "member"}).status_code == 200


def test_email_change_wrong_password_counts_and_is_logged(member, make_client, db_session):
    _, c = member
    for _ in range(5):
        r = c.put("/auth/me", json={"email": "x@example.test", "current_password": "Wrong-Password-000",
                                     "name": "Should Not Save"})
        assert r.status_code == 400 and r.json()["detail"] == "Current password is incorrect."
    assert c.get("/auth/me").json()["name"] == "Ana Souza"  # o nome não foi gravado junto com a falha
    events = db_session.query(AuthEvent).filter(AuthEvent.event == "login_failure").all()
    assert sum(1 for e in events if (e.details or {}).get("where") == "change_email") == 5
    # Bloqueada: a sessão continua válida, então a resposta é 429 (não 401).
    r = c.put("/auth/me", json={"email": "x@example.test", "current_password": MEMBER_PASSWORD})
    assert r.status_code == 429 and r.json()["detail"] == auth.MSG_LOCKED
    assert c.get("/auth/me").status_code == 200
    r = c.post("/auth/me/password", json={"current_password": MEMBER_PASSWORD, "new_password": OTHER_PASSWORD})
    assert r.status_code == 429
    assert login(make_client(), MEMBER_EMAIL, MEMBER_PASSWORD).json()["detail"] == auth.MSG_LOCKED


def test_email_change_revokes_pending_tokens(admin_client, member, make_client):
    member_data, c = member
    pending = token_from(admin_client.post(f"/users/{member_data['id']}/reset-link").json()["link"])
    r = c.put("/auth/me", json={"email": "ana2@example.test", "current_password": MEMBER_PASSWORD})
    assert r.status_code == 200
    assert make_client().post("/auth/token/check", json={"token": pending, "purpose": "reset"}).status_code == 400


def test_reset_clears_failures_and_unlocks(admin_client, member, make_client):
    member_data, _ = member
    c = make_client()
    for _ in range(5):
        login(c, MEMBER_EMAIL, "Wrong-Password-000")
    assert login(c, MEMBER_EMAIL, MEMBER_PASSWORD).json()["detail"] == auth.MSG_LOCKED
    token = token_from(admin_client.post(f"/users/{member_data['id']}/reset-link").json()["link"])
    assert make_client().post("/auth/reset-password", json={"token": token, "password": OTHER_PASSWORD}).status_code == 200
    assert login(make_client(), MEMBER_EMAIL, OTHER_PASSWORD).status_code == 200


def test_invite_token_cannot_reset_and_reset_token_cannot_accept(admin_client, member, make_client):
    member_data, _ = member
    invite_token = token_from(invite(admin_client, email="bia@example.test", name="Bia Reis")["link"])
    r = make_client().post("/auth/reset-password", json={"token": invite_token, "password": OTHER_PASSWORD})
    assert r.status_code == 400 and r.json()["detail"] == auth.MSG_RESET_INVALID
    reset_token = token_from(admin_client.post(f"/users/{member_data['id']}/reset-link").json()["link"])
    r = make_client().post("/auth/accept-invite", json={"token": reset_token, "password": OTHER_PASSWORD})
    assert r.status_code == 400 and r.json()["detail"] == auth.MSG_INVITE_INVALID
    # Os dois continuam valendo para o próprio propósito.
    assert make_client().post("/auth/token/check", json={"token": invite_token, "purpose": "invite"}).status_code == 200
    assert make_client().post("/auth/token/check", json={"token": reset_token, "purpose": "reset"}).status_code == 200


def test_anonymize_unassigns_cycles_and_strips_emails(admin_client, member, db_session):
    member_data, _ = member
    admin_client.put(f"/users/{member_data['id']}", json={"email": "ana.changed@example.test"})
    cycle = Cycle(name="Cycle of Ana", start_date=auth.utcnow().date(), owner_user_id=member_data["id"])
    db_session.add(cycle)
    db_session.commit()
    assert admin_client.post(f"/users/{member_data['id']}/anonymize").status_code == 204
    db_session.expire_all()
    assert db_session.get(Cycle, cycle.id).owner_user_id is None
    changed = db_session.query(AuthEvent).filter(AuthEvent.event == "email_changed").one()
    assert "from" not in (changed.details or {}) and "to" not in (changed.details or {})


def test_cli_link_owner(admin_client, db_session):
    free = Owner(name="Legacy Owner")
    db_session.add(free)
    db_session.commit()
    invite(admin_client, email="new@example.test", name="New Person")
    user = user_service.link_owner(db_session, free.id, "new@example.test")
    assert user.owner_id == free.id
    ev = db_session.query(AuthEvent).filter(AuthEvent.event == "owner_linked").one()
    assert ev.actor_kind == "cli"

    # Conta cujo owner já tem ideias não troca de owner pela linha de comando.
    other = Owner(name="Another Legacy")
    db_session.add(other)
    db_session.add(Idea(name="Owned idea", owner_id=free.id))
    db_session.commit()
    with pytest.raises(HTTPException) as e:
        user_service.link_owner(db_session, other.id, "new@example.test")
    assert e.value.detail == user_service.MSG_LINK_HAS_IDEAS
