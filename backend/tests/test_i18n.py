"""Translation of the server (English / Brazilian Portuguese).

docs/translation/01-analysis-plan-and-execution.md, Part 2 §4 (decisions L-1, L-3) and risks R-5, R-6, R-8:
- the account's language (app_user.language, PUT /auth/me/language, `language` in /auth/me);
- the language of each request comes from Accept-Language; without it, English exactly as before;
- every message the code passes to tr() has a Portuguese translation with the same placeholders.
"""
import ast
import os
import string
from datetime import datetime, timezone

import pytest

import i18n
from i18n import format_date, language_from_header, pt_BR, tr, use_language
from models.user import AppUser, AuthEvent
from schemas.cycle import DateCandidateOrigin
from services import cycle_service

from test_auth import MEMBER_EMAIL, MEMBER_PASSWORD, login, member  # noqa: F401  (member: fixture)
from test_visibility import ana, new_idea, new_planning  # noqa: F401  (ana: fixture)

PT = {"Accept-Language": "pt-BR"}
APP_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


# ------------------------------------------------------------------ catalog (R-8)

def _app_sources():
    for folder, dirs, files in os.walk(APP_DIR):
        dirs[:] = [d for d in dirs if d not in ("tests", "migrations", "__pycache__")]
        for name in files:
            if name.endswith(".py"):
                path = os.path.join(folder, name)
                with open(path, encoding="utf-8") as f:
                    yield os.path.relpath(path, APP_DIR), ast.parse(f.read())


def _scan():
    """(msgids passed to tr(), English message constants, tr() calls that pass a formatted string)."""
    constants, calls = {}, []
    for path, tree in _app_sources():
        for node in tree.body:
            if (isinstance(node, ast.Assign) and len(node.targets) == 1 and isinstance(node.targets[0], ast.Name)
                    and node.targets[0].id.isupper() and isinstance(node.value, ast.Constant)
                    and isinstance(node.value.value, str)):
                constants[node.targets[0].id] = node.value.value
        calls += [(path, node) for node in ast.walk(tree)
                  if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "tr"]

    msgids, formatted = set(), []
    for path, call in calls:
        arg = call.args[0]
        if isinstance(arg, ast.Constant):
            msgids.add(arg.value)
        elif isinstance(arg, (ast.Name, ast.Attribute)) and (getattr(arg, "id", None) or arg.attr) in constants:
            msgids.add(constants[getattr(arg, "id", None) or arg.attr])
        elif isinstance(arg, (ast.JoinedStr, ast.BinOp, ast.Call)):
            formatted.append(f"{path}:{call.lineno}")
        # Anything else is a variable (e.g. tr(problems[0])): its values are MSG_ constants, checked below.
    message_constants = {v for k, v in constants.items() if k.startswith("MSG_") or k == "HIDDEN_PLANNING"}
    return msgids, message_constants, formatted


def _placeholders(template):
    return {field for _, field, _, _ in string.Formatter().parse(template) if field is not None}


def test_every_message_has_a_portuguese_translation_with_the_same_placeholders():
    msgids, constants, formatted = _scan()
    assert len(msgids) > 60  # the scan really found the messages
    assert formatted == [], "tr() needs the template, not a formatted string: tr('... {x}', x=value)"
    missing = sorted(m for m in msgids | constants if not pt_BR.MESSAGES.get(m, "").strip())
    assert missing == []
    wrong = sorted(m for m in msgids | constants if _placeholders(pt_BR.MESSAGES[m]) != _placeholders(m))
    assert wrong == []


def test_catalog_has_no_leftover_entries():
    msgids, constants, _ = _scan()
    assert sorted(set(pt_BR.MESSAGES) - msgids - constants) == []


def test_tr_fills_values_and_never_fails():
    template = "This cycle belongs to {owner}. You can only remove your own plannings from it."
    assert tr(template, owner="Ana {x}") == "This cycle belongs to Ana {x}. You can only remove your own plannings from it."
    with use_language("pt-BR"):
        assert tr(template, owner="Ana") == "Este ciclo pertence a Ana. Você só pode remover dele os seus próprios planejamentos."
        assert tr("A message nobody translated.") == "A message nobody translated."
        assert tr("Missing {value}") == "Missing {value}"  # a forgotten value never raises
    assert i18n.current_language() == "en"  # outside a request (CLI, services called directly)


def test_broken_translation_falls_back_to_english(monkeypatch):
    monkeypatch.setitem(pt_BR.MESSAGES, "Due date {due_date} falls outside cycle '{cycle}' ({period}).", "{oops}")
    with use_language("pt-BR"):
        assert tr("Due date {due_date} falls outside cycle '{cycle}' ({period}).",
                  due_date="2026-03-01", cycle="C", period="p") == "Due date 2026-03-01 falls outside cycle 'C' (p)."


@pytest.mark.parametrize("header, language", [
    (None, "en"), ("", "en"), ("en", "en"), ("en-US,pt-BR;q=0.9", "en"), ("fr-FR", "en"), ("*", "en"),
    ("pt-BR", "pt-BR"), ("pt", "pt-BR"), ("pt-PT", "pt-BR"), ("PT-br", "pt-BR"),
    ("pt-BR,pt;q=0.9,en;q=0.8", "pt-BR"), (" pt ; q=0.5 , en", "pt-BR"),
])
def test_language_from_header(header, language):
    assert language_from_header(header) == language


def test_dates_in_messages():
    day = datetime(2026, 12, 7, 15, tzinfo=timezone.utc)
    assert format_date(day) == "Dec 7, 2026"
    with use_language("pt-BR"):
        assert format_date(day) == "7 de dez. de 2026"
        assert format_date(datetime(2025, 5, 1)) == "1 de mai. de 2025"


def test_origin_inside_messages_is_the_raw_value_in_english():
    assert [cycle_service._origin_label(o) for o in DateCandidateOrigin] == [o.value for o in DateCandidateOrigin]
    with use_language("pt-BR"):
        assert [cycle_service._origin_label(o) for o in DateCandidateOrigin] == ["planejamento", "checklist", "ciclo"]


# ------------------------------------------------------------------ account language (L-1)

def _events(db):
    db.expire_all()
    return db.query(AuthEvent).count()


def test_language_is_null_until_chosen_and_saved_in_the_account(admin_client, member, make_client, db_session):
    member_data, c = member
    assert c.get("/auth/me").json()["language"] is None
    assert admin_client.get("/auth/me").json()["language"] is None
    before_events = _events(db_session)
    before_updated = db_session.get(AppUser, member_data["id"]).updated_at

    r = c.put("/auth/me/language", json={"language": "pt-BR"})
    assert r.status_code == 200, r.text
    assert r.json()["language"] == "pt-BR" and r.json()["email"] == MEMBER_EMAIL
    assert c.get("/auth/me").json()["language"] == "pt-BR"
    db_session.expire_all()
    assert db_session.get(AppUser, member_data["id"]).updated_at > before_updated
    # A preference, not a security change: nothing in the security log.
    assert _events(db_session) == before_events

    # It follows the person: the login response already carries it.
    assert login(make_client(), MEMBER_EMAIL, MEMBER_PASSWORD).json()["user"]["language"] == "pt-BR"
    # The admin chooses theirs too, back and forth.
    assert admin_client.put("/auth/me/language", json={"language": "pt-BR"}).json()["language"] == "pt-BR"
    assert admin_client.put("/auth/me/language", json={"language": "en"}).json()["language"] == "en"
    assert c.get("/auth/me").json()["language"] == "pt-BR"  # each account keeps its own


@pytest.mark.parametrize("body", [
    {"language": "fr"}, {"language": "pt"}, {"language": "PT-BR"}, {"language": ""}, {"language": None},
    {}, {"language": "en", "extra": 1},
])
def test_language_rejects_other_values(member, body):
    _, c = member
    assert c.put("/auth/me/language", json=body).status_code == 422
    assert c.get("/auth/me").json()["language"] is None


def test_language_route_requires_session_and_csrf(member, make_client):
    _, c = member
    assert make_client().put("/auth/me/language", json={"language": "en"}).status_code == 401
    assert c.put("/auth/me/language", json={"language": "en"},
                 headers={"Origin": "https://evil.example"}).status_code == 403
    assert c.put("/auth/me/language", json={"language": "en"},
                 headers={"X-Requested-With": "Other"}).status_code == 403
    assert c.get("/auth/me").json()["language"] is None


def test_database_refuses_other_languages(db_session, admin_user):
    from sqlalchemy.exc import IntegrityError

    admin_user = db_session.get(AppUser, admin_user.id)
    admin_user.language = "fr"
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()


# ------------------------------------------------------------------ messages in the request's language (L-3)

def test_auth_errors_follow_the_header(member, make_client):
    anon = make_client()
    assert anon.get("/auth/me").json()["detail"] == "Not signed in."
    assert anon.get("/auth/me", headers=PT).json()["detail"] == "Você não está conectado."
    assert anon.get("/auth/me", headers={"Accept-Language": "pt-PT"}).json()["detail"] == "Você não está conectado."
    assert anon.get("/auth/me", headers={"Accept-Language": "en-US,pt;q=0.9"}).json()["detail"] == "Not signed in."
    r = login(anon, MEMBER_EMAIL, "Wrong-Password-000")
    assert r.json()["detail"] == "Incorrect email or password."
    r = anon.post("/auth/login", json={"email": MEMBER_EMAIL, "password": "x"}, headers=PT)
    assert r.json()["detail"] == "E-mail ou senha incorretos."
    # CSRF (a dependency) and the admin-only rule.
    r = anon.post("/auth/login", json={"email": MEMBER_EMAIL, "password": MEMBER_PASSWORD},
                  headers={**PT, "Origin": "https://evil.example"})
    assert r.status_code == 403 and r.json()["detail"] == "Solicitação bloqueada: origem inesperada."
    _, c = member
    assert c.get("/users/", headers=PT).json()["detail"] == "Só administradores podem fazer isso."
    assert c.get("/users/").json()["detail"] == "Only admins can do this."


def test_read_only_cycle_message_names_the_owner(ana, admin_client):
    _, a = ana
    p = new_planning(a, new_idea(a, "Ana idea")["id"], due_date="2026-02-10")
    cycle = admin_client.post("/cycle/", json={"name": "Admin cycle", "start_date": "2026-01-01",
                                               "due_date": "2026-03-01"}).json()
    assert admin_client.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": p["id"]}).status_code == 200

    r = a.put(f"/cycle/{cycle['id']}", json={"name": "Mine now"})
    assert r.status_code == 403
    assert r.json()["detail"] == "This cycle belongs to Root Person. You can only remove your own plannings from it."
    r = a.put(f"/cycle/{cycle['id']}", json={"name": "Mine now"}, headers=PT)
    assert r.status_code == 403
    assert r.json()["detail"] == "Este ciclo pertence a Root Person. Você só pode remover dele os seus próprios planejamentos."
    # A planning's due date outside the cycle: 409 with the cycle's data as data, the message translated.
    r = a.put(f"/planning/{p['id']}", json={"due_date": "2026-04-01"}, headers=PT)
    assert r.status_code == 409
    conflict = r.json()["detail"]["conflicts"][0]
    assert conflict["cycle_name"] == "Admin cycle" and conflict["due_date"] == "2026-03-01"
    assert conflict["message"] == "O prazo 2026-04-01 fica fora do ciclo 'Admin cycle' (2026-01-01 a 2026-03-01)."
    assert r.json()["detail"]["message"] == conflict["message"]


def test_cycle_date_conflict_messages(client, make_cycle, make_planning):
    cycle = make_cycle(start_date="2026-01-01", due_date="2026-03-31")
    planning = make_planning(due_date="2026-03-15")
    assert client.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": planning["id"]}).status_code == 200

    english = client.patch(f"/cycle/{cycle['id']}/due-date", json={"due_date": "2026-02-28"})
    portuguese = client.patch(f"/cycle/{cycle['id']}/due-date", json={"due_date": "2026-02-28"}, headers=PT)
    assert english.status_code == portuguese.status_code == 409
    en, pt = english.json()["detail"], portuguese.json()["detail"]
    assert en["message"] == "Updating cycle due_date creates conflicts with bound plannings."
    assert pt["message"] == "Alterar o prazo do ciclo cria conflitos com planejamentos vinculados."
    assert en["conflicts"][0]["message"] == (
        "Planning due_date (2026-03-15) falls outside the new cycle period (2026-01-01 to 2026-02-28).")
    assert pt["conflicts"][0]["message"] == (
        "O prazo do planejamento (2026-03-15) fica fora do novo período do ciclo (2026-01-01 a 2026-02-28).")
    # Only the messages change: ids, names, dates and the origin stay as data.
    strip = lambda conflicts: [{k: v for k, v in c.items() if k != "message"} for c in conflicts]  # noqa: E731
    assert strip(en["conflicts"]) == strip(pt["conflicts"])
    assert pt["conflicts"][0]["origin"] == "planning"

    r = client.put(f"/cycle/{cycle['id']}", json={"start_date": "2026-03-20", "due_date": "2026-04-30"}, headers=PT)
    assert r.json()["detail"]["message"] == (
        "Alterar a data de início e o prazo do ciclo cria conflitos com planejamentos vinculados.")
    r = client.put(f"/cycle/{cycle['id']}", json={"start_date": "2026-03-20", "due_date": "2026-04-30"})
    assert r.json()["detail"]["message"] == (
        "Updating cycle start_date and due_date creates conflicts with bound plannings.")


def test_bind_conflict_and_confirmation_messages(client, make_cycle, make_planning):
    cycle = make_cycle(start_date="2026-01-01", due_date="2026-03-31")
    planning = make_planning(due_date="2026-05-01")
    r = client.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": planning["id"]}, headers=PT)
    assert r.status_code == 409
    detail = r.json()["detail"]
    assert detail["message"] == (
        "O prazo calculado (2026-05-01, origem: 'planejamento') fica fora do período do ciclo "
        "(2026-01-01 a 2026-03-31).")
    assert detail["conflicts"][0]["origin"] == "planning" and detail["conflicts"][0]["candidate_due_date"] == "2026-05-01"
    r = client.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": planning["id"]})
    assert r.json()["detail"]["message"] == (
        "Calculated due_date (2026-05-01) from origin 'planning' falls outside the cycle range "
        "(2026-01-01 to 2026-03-31).")

    no_date = make_planning()
    r = client.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": no_date["id"]}, headers=PT)
    assert r.status_code == 422
    assert r.json()["detail"]["message"] == (
        "O planejamento não tem prazo. A data proposta é 2026-03-31 (origem: ciclo). É preciso confirmar.")
    assert r.json()["detail"]["origin"] == "cycle"


def test_custom_validation_messages_are_translated_and_builtin_ones_are_not(client, make_planning):
    planning = make_planning()
    english = client.put(f"/planning/{planning['id']}", json={"status": None}).json()["detail"]
    portuguese = client.put(f"/planning/{planning['id']}", json={"status": None}, headers=PT).json()["detail"]
    assert english[0]["msg"] == "Value error, status cannot be null"
    assert portuguese[0]["msg"] == "Value error, O campo status não pode ficar vazio"
    assert portuguese[0]["loc"] == english[0]["loc"] and portuguese[0]["type"] == english[0]["type"] == "value_error"

    body = {"idea_id": planning["idea"]["id"], "start_date": "2026-03-01", "due_date": "2026-02-01"}
    r = client.post("/planning/", json=body, headers=PT)
    assert r.status_code == 422
    assert r.json()["detail"][0]["msg"] == "Value error, O prazo não pode ser anterior à data de início"
    assert client.post("/planning/", json=body).json()["detail"][0]["msg"] == (
        "Value error, due_date cannot be earlier than start_date")

    # Pydantic's own messages stay in English: the frontend turns them into friendly text.
    r = client.post("/cycle/", json={"name": "x" * 300, "start_date": "2026-01-01"}, headers=PT)
    assert r.status_code == 422 and r.json()["detail"][0]["msg"] == "String should have at most 255 characters"


def test_service_and_database_errors(client, owner):
    assert client.get("/ideas/999999", headers=PT).json()["detail"] == "Ideia não encontrada"
    assert client.get("/ideas/999999").json()["detail"] == "Idea not found"
    assert client.get("/cycle/999999", headers=PT).json()["detail"] == "Ciclo não encontrado"
    # DataError handler (an id beyond the database integer).
    r = client.post("/ideas/", json={"name": "x", "owner_id": owner["id"], "category_id": 2**31}, headers=PT)
    assert r.status_code == 422 and r.json()["detail"] == "Um dos valores não é válido."
    r = client.post("/ideas/", json={"name": "Bad\x00name", "owner_id": owner["id"]}, headers=PT)
    assert r.status_code == 422 and r.json()["detail"] == "O texto não pode conter o caractere NUL."


def test_sign_in_notice_date_follows_the_language(admin_client, member, make_client, db_session):
    member_data, _ = member
    assert admin_client.put(f"/users/{member_data['id']}", json={"email": "ana.new@example.test"}).status_code == 200
    # Fixed dates, so the expected text doesn't depend on today.
    db_session.query(AppUser).filter(AppUser.id == member_data["id"]).update(
        {AppUser.notices_seen_at: datetime(2025, 1, 1, tzinfo=timezone.utc)})
    db_session.query(AuthEvent).filter(AuthEvent.event == "email_changed").update(
        {AuthEvent.at: datetime(2025, 5, 7, 12, tzinfo=timezone.utc)})
    db_session.commit()

    c = make_client()
    r = c.post("/auth/login", json={"email": "ana.new@example.test", "password": MEMBER_PASSWORD}, headers=PT)
    assert r.status_code == 200, r.text
    assert r.json()["notices"] == ["Seu e-mail foi alterado por um administrador em 7 de mai. de 2025."]

    db_session.query(AppUser).filter(AppUser.id == member_data["id"]).update(
        {AppUser.notices_seen_at: datetime(2025, 1, 1, tzinfo=timezone.utc)})
    db_session.commit()
    r = login(make_client(), "ana.new@example.test", MEMBER_PASSWORD)
    assert r.json()["notices"] == ["Your email was changed by an admin on May 7, 2025."]
