# 시연 2막 스위치: 누구나 읽고, 교사만 바꾼다
def test_demo_act2_switch(client, auth):
    assert client.get("/demo/settings", headers=auth("parent1")).json() == {"act2": True}
    assert client.post("/demo/settings", json={"act2": False}, headers=auth("parent1")).status_code == 403
    r = client.post("/demo/settings", json={"act2": False}, headers=auth("teacher1"))
    assert r.json() == {"act2": False}
    assert client.get("/demo/settings", headers=auth("parent1")).json() == {"act2": False}
    client.post("/demo/settings", json={"act2": True}, headers=auth("teacher1"))
    assert client.get("/demo/settings").status_code == 401
