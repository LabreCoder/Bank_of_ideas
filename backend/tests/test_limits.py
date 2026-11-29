"""B02 — limites de tamanho validados no schema (422) em vez de erro no banco (500)."""


def test_category_description_over_200_is_422(client, category):
    assert client.post("/category/", json={"name": "c", "description": "x" * 201}).status_code == 422
    assert client.put(f"/category/{category['id']}", json={"description": "x" * 201}).status_code == 422
    assert client.post("/category/", json={"name": "c", "description": "x" * 200}).status_code == 201


def test_cycle_name_over_255_is_422(client, make_cycle):
    assert client.post("/cycle/", json={"name": "x" * 256, "start_date": "2026-01-01"}).status_code == 422
    cycle = make_cycle()
    assert client.put(f"/cycle/{cycle['id']}", json={"name": "x" * 256}).status_code == 422


def test_idea_name_over_200_is_422(client, make_idea, owner):
    """X03 — idea.name VARCHAR(200) (migração Alembic 0002)."""
    assert client.post("/ideas/", json={"name": "x" * 201, "owner_id": owner["id"]}).status_code == 422
    assert client.post("/ideas/", json={"name": "x" * 200, "owner_id": owner["id"]}).status_code == 201
    idea = make_idea()
    assert client.put(f"/ideas/{idea['id']}", json={"name": "x" * 201}).status_code == 422


def test_category_color_is_optional_and_validated(client):
    # Sem cor: automática (null). Com cor: só "#RRGGBB".
    auto = client.post("/category/", json={"name": "auto"}).json()
    assert auto["color"] is None
    assert client.post("/category/", json={"name": "c", "color": "red"}).status_code == 422
    assert client.post("/category/", json={"name": "c", "color": "#12345"}).status_code == 422
    ok = client.post("/category/", json={"name": "c", "color": "#A99CF0"})
    assert ok.status_code == 201 and ok.json()["color"] == "#A99CF0"


def test_category_color_can_be_changed_and_cleared(client):
    cat = client.post("/category/", json={"name": "c"}).json()
    r = client.put(f"/category/{cat['id']}", json={"color": "#112233"})
    assert r.status_code == 200 and r.json()["color"] == "#112233"
    # Editar só o nome não mexe na cor
    r = client.put(f"/category/{cat['id']}", json={"name": "novo"})
    assert r.json()["color"] == "#112233"
    # null volta para a cor automática
    r = client.put(f"/category/{cat['id']}", json={"color": None})
    assert r.status_code == 200 and r.json()["color"] is None
