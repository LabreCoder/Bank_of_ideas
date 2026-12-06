"""Idea CRUD — current behavior (baseline before the Phase 1 fixes)."""


def test_create_idea(client, owner, category):
    r = client.post(
        "/ideas/",
        json={
            "name": "New idea",
            "description": "desc",
            "owner_id": owner["id"],
            "category_id": category["id"],
        },
    )
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["name"] == "New idea"
    assert body["owner"]["id"] == owner["id"]
    assert body["category"]["id"] == category["id"]
    assert body["is_active"] is True
    assert body["execution_status"] == "Free"


def test_get_and_list_ideas(client, make_idea):
    idea = make_idea("Listed")
    assert client.get(f"/ideas/{idea['id']}").json()["name"] == "Listed"
    names = [i["name"] for i in client.get("/ideas/").json()]
    assert "Listed" in names


def test_update_idea(client, make_idea):
    idea = make_idea("Before")
    r = client.put(f"/ideas/{idea['id']}", json={"name": "After", "description": "new"})
    assert r.status_code == 200, r.text
    assert r.json()["name"] == "After"
    assert r.json()["description"] == "new"


def test_toggle_active_and_filter(client, make_idea):
    idea = make_idea("Toggle")
    r = client.patch(f"/ideas/{idea['id']}/toggle-active")
    assert r.status_code == 200, r.text
    assert r.json()["is_active"] is False

    inactive_ids = [i["id"] for i in client.get("/ideas/", params={"active": False}).json()]
    active_ids = [i["id"] for i in client.get("/ideas/", params={"active": True}).json()]
    assert idea["id"] in inactive_ids
    assert idea["id"] not in active_ids

    r = client.patch(f"/ideas/{idea['id']}/toggle-active")
    assert r.json()["is_active"] is True


def test_idea_not_found(client):
    assert client.get("/ideas/999999").status_code == 404
