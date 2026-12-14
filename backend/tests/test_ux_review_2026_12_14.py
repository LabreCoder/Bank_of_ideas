"""UX review, Phase 1 (docs/ux-review/01-analysis-plan-and-execution.md, UX-19).

Settings disables "Delete" up front, with the reason, instead of confirming and then being
refused. For that the lists say what is in use: how many ideas use each category, and whether
an account has data. Both are for admins only, like the owners' idea count.
"""
from test_visibility import make_member, new_idea


def test_category_list_has_idea_count_for_admins(client, category, make_idea):
    other = client.post("/category/", json={"name": "Unused"}).json()
    make_idea("A", category_id=category["id"])
    make_idea("B", category_id=category["id"])
    rows = {c["id"]: c for c in client.get("/category/").json()}
    assert rows[category["id"]]["idea_count"] == 2
    assert rows[other["id"]]["idea_count"] == 0


def test_category_list_hides_idea_count_from_members(admin_client, make_client, category):
    _, member = make_member(admin_client, make_client, "ana@example.test", "Ana Souza")
    rows = member.get("/category/").json()
    assert rows and all(row["idea_count"] is None for row in rows)


def test_user_list_says_which_accounts_have_data(admin_client, make_client):
    ana, ana_client = make_member(admin_client, make_client, "ana@example.test", "Ana Souza")
    bruno, _ = make_member(admin_client, make_client, "bruno@example.test", "Bruno Lima")
    new_idea(ana_client, "Ana's idea")
    rows = {u["id"]: u for u in admin_client.get("/users/").json()}
    assert rows[ana["id"]]["has_data"] is True
    assert rows[bruno["id"]]["has_data"] is False
    # The flag matches the server's own rule: the account without data can be deleted.
    assert admin_client.delete(f"/users/{bruno['id']}").status_code == 204
    assert admin_client.delete(f"/users/{ana['id']}").status_code == 409
