"""Tour de boas-vindas (v1): progresso por conta e passos marcados pelos dados.

docs/onboarding/PLANO_TOUR.md e ESPECIFICACAO_TOUR.md §3–§4.
"""
import threading

from models.onboarding import UserOnboarding
from conftest import new_client

from test_visibility import ana, bruno, make_member, new_idea, new_planning  # noqa: F401

URL = "/auth/me/onboarding"


def states(body):
    return {s["id"]: s["state"] for s in body["steps"]}


def test_new_member_starts_with_welcome_and_blocked_steps(ana):
    _, a = ana
    body = a.get(URL).json()
    assert body["status"] == "new" and body["welcome_seen"] is False and body["role"] == "member"
    assert [s["id"] for s in body["steps"]] == ["T-01", "T-02", "T-03", "T-04", "T-05", "T-07"]
    st = {s["id"]: s for s in body["steps"]}
    assert st["T-01"]["state"] == "todo"
    assert st["T-02"]["state"] == "blocked" and st["T-02"]["reason"] == "Create an idea first."
    assert st["T-03"]["state"] == "blocked" and st["T-03"]["reason"] == "Create a planning first."
    # Sem categorias, o passo de categoria não vale e sai do total.
    assert st["T-05"]["state"] == "not_applicable"
    assert st["T-05"]["reason"] == "No categories yet. Only admins can add them."
    assert body["total"] == 5 and body["done"] == 0 and body["all_resolved"] is False


def test_steps_are_marked_by_the_data_and_do_not_reopen(ana, admin_client):
    _, a = ana
    admin_client.post("/category/", json={"name": "Video"})
    idea = new_idea(a, "Ana idea")
    assert states(a.get(URL).json())["T-01"] == "done"
    p = new_planning(a, idea["id"], checklist_items=[{"description": "Outline"}])
    assert states(a.get(URL).json())["T-02"] == "done"
    # Apagar o planning depois não "reabre" o passo (achado RT-02).
    assert a.delete(f"/planning/{p['id']}").status_code == 204
    assert states(a.get(URL).json())["T-02"] == "done"


def test_planning_without_checklist_is_not_enough(ana):
    _, a = ana
    idea = new_idea(a, "Ana idea")
    new_planning(a, idea["id"])
    st = states(a.get(URL).json())
    assert st["T-02"] == "todo" and st["T-03"] == "todo"  # T-03 só exige ter planning


def test_cycle_step_needs_own_cycle_with_planning(ana):
    _, a = ana
    p = new_planning(a, new_idea(a, "Ana idea")["id"], due_date="2026-02-01")
    cycle = a.post("/cycle/", json={"name": "Sprint", "start_date": "2026-01-01"}).json()
    assert states(a.get(URL).json())["T-03"] == "todo"
    a.post(f"/cycle/{cycle['id']}/bind", json={"planning_id": p["id"]})
    assert states(a.get(URL).json())["T-03"] == "done"


def test_facts_only_count_my_own_work(ana, admin_client):
    _, a = ana
    new_idea(admin_client, "Admin idea")
    body = a.get(URL).json()
    assert body["facts"]["has_idea"] is False and states(body)["T-01"] == "todo"
    # Admin com "Everyone" também conta só o que é dele.
    admin_body = admin_client.get(URL).json()
    assert admin_body["facts"]["has_idea"] is True


def test_admin_sequence_and_admin_only_steps(admin_client, ana):
    body = admin_client.get(URL).json()
    assert [s["id"] for s in body["steps"]] == ["T-01", "T-02", "T-03", "T-04", "T-06", "T-07", "T-08", "T-09"]
    st = states(body)
    # Ana existe (outra conta) → convite já está feito; sem categorias, T-06 a fazer.
    assert st["T-08"] == "done" and st["T-06"] == "todo"
    admin_client.post("/category/", json={"name": "Video"})
    assert states(admin_client.get(URL).json())["T-06"] == "done"


def test_put_marks_and_status(ana):
    _, a = ana
    body = a.put(URL, json={"welcome_seen": True, "status": "running", "steps": {"T-04": "done", "T-01": "skipped"}}).json()
    assert body["welcome_seen"] is True and body["status"] == "running"
    st = states(body)
    assert st["T-04"] == "done" and st["T-01"] == "skipped"
    assert body["resolved"] == 2 and body["done"] == 1
    # "todo" desfaz a marca; o pulado vira de novo um passo a fazer.
    assert states(a.put(URL, json={"steps": {"T-01": "todo"}}).json())["T-01"] == "todo"
    # Duas mudanças separadas não apagam uma à outra (mescla por chave).
    a.put(URL, json={"steps": {"T-07": "done"}})
    assert states(a.get(URL).json())["T-04"] == "done"


def test_put_validation(ana):
    _, a = ana
    assert a.put(URL, json={"steps": {"T-99": "done"}}).status_code == 422
    assert a.put(URL, json={"steps": {"T-01": "maybe"}}).status_code == 422
    assert a.put(URL, json={"status": "new"}).status_code == 422
    assert a.put(URL, json={"unknown": 1}).status_code == 422


def test_hide_list_complete_and_restart(ana):
    _, a = ana
    a.put(URL, json={"checklist_hidden": True, "status": "paused", "steps": {"T-04": "done", "T-07": "done"}})
    new_idea(a, "Ana idea")
    body = a.put(URL, json={"status": "completed"}).json()
    assert body["checklist_hidden"] is True and body["status"] == "completed"
    # "Restart tour": limpa as marcas manuais, volta a rodar e mostra a lista;
    # os passos feitos pelos dados voltam marcados na mesma resposta.
    body = a.put(URL, json={"restart": True}).json()
    assert body["status"] == "running" and body["checklist_hidden"] is False
    st = states(body)
    assert st["T-04"] == "todo" and st["T-07"] == "todo" and st["T-01"] == "done"


def test_all_resolved_when_everything_is_done_or_skipped(ana):
    _, a = ana
    a.put(URL, json={"steps": {s: "skipped" for s in ["T-01", "T-02", "T-03", "T-04", "T-07"]}})
    body = a.get(URL).json()
    assert body["all_resolved"] is True and body["total"] == 5


def test_requires_session_and_csrf(anon_client, ana):
    assert anon_client.get(URL).status_code == 401
    _, a = ana
    r = a.put(URL, json={"status": "paused"}, headers={"Origin": "https://evil.example"})
    assert r.status_code == 403


def test_each_account_sees_only_its_own_progress(ana, bruno):
    (_, a), (_, b) = ana, bruno
    a.put(URL, json={"steps": {"T-04": "done"}, "status": "running"})
    body_b = b.get(URL).json()
    assert body_b["status"] == "new" and states(body_b)["T-04"] == "todo"


def test_progress_is_deleted_with_the_account(admin_client, make_client, db_session):
    user, c = make_member(admin_client, make_client, "ana@example.test", "Ana Souza")
    c.put(URL, json={"status": "running"})
    assert db_session.query(UserOnboarding).filter(UserOnboarding.user_id == user["id"]).count() == 1
    assert admin_client.delete(f"/users/{user['id']}").status_code == 204
    db_session.expire_all()
    assert db_session.query(UserOnboarding).filter(UserOnboarding.user_id == user["id"]).count() == 0


def test_two_tabs_creating_the_row_at_the_same_time(ana):
    """Primeira gravação vinda de duas abas ao mesmo tempo: nenhuma falha (RT-14)."""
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
        threading.Thread(target=worker, args=(0, {"steps": {"T-04": "done"}})),
        threading.Thread(target=worker, args=(1, {"steps": {"T-07": "done"}})),
    ]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=60)
    for c in clients:
        c.__exit__(None, None, None)
    assert results == [200, 200]
    st = states(a.get(URL).json())
    assert st["T-04"] == "done" and st["T-07"] == "done"
