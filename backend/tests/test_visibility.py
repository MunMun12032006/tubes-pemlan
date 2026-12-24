from tests.test_teams import env, make_game, make_tournament, signup  # noqa: F401


def test_draft_privat_dan_lobby_tidak_bocor(env):  # noqa: F811
    client, _, _ = env
    org, a, b, x = (signup(client, n) for n in ("org_v", "a_v", "b_v", "x_v"))
    game = make_game(client, org, name="Vis", participant_type="individual", team_size=1)
    t = make_tournament(client, org, game)
    url = f"/api/tournaments/{t['id']}"

    def listed(who=None):
        r = client.get("/api/tournaments", headers=who["headers"] if who else {})
        return [row["id"] for row in r.json()]

    assert t["id"] not in listed()
    assert t["id"] in listed(org)
    assert client.get(url).status_code == 404

    client.post(f"{url}/status", json={"status": "open"}, headers=org["headers"])
    for user in (a, b):
        assert client.post(f"{url}/register", json={}, headers=user["headers"]).status_code == 201
    client.post(f"{url}/start", headers=org["headers"])
    match_id = client.get(f"{url}/matches").json()[0]["id"]
    r = client.patch(f"/api/matches/{match_id}/meta", json={"lobby_info": {"password": "rahasia"}},
                     headers=org["headers"])
    assert r.status_code == 200, r.text

    def lobby(who=None):
        r = client.get(f"{url}/matches", headers=who["headers"] if who else {})
        return r.json()[0]["lobby_info"]

    assert lobby() is None and lobby(x) is None
    assert lobby(a) == lobby(org) == {"password": "rahasia"}
