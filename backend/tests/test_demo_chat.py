"""시연용 예시 대화방 — 맨 위 고정, 뽑기 전 할 일 · 일정 비우기, 종료 뒤 다시 열면 처음 상태"""
import pytest
from sqlalchemy import text

from app import demo_chat
from app.db.database import SessionLocal

pytestmark = pytest.mark.usefixtures("clean_messages")


@pytest.fixture
def demo(engine, ids):
    demo_chat._parent_id = None
    with SessionLocal() as db:
        conv = demo_chat.ensure(db)
    yield conv
    with engine.begin() as c:  # 다른 시험에 예시 방이 안 보이게 지운다
        c.execute(text("DELETE FROM tasks WHERE conversation_id = :c"), {"c": conv})
        c.execute(text("DELETE FROM messages WHERE conversation_id = :c"), {"c": conv})
        c.execute(text("DELETE FROM conversations WHERE id = :c"), {"c": conv})
        c.execute(text("DELETE FROM users WHERE login_id = :l"), {"l": demo_chat.DEMO_LOGIN})
    demo_chat._parent_id = None


def test_예시_방은_한_번만_만들고_목록_맨_위에_있다(client, auth, demo):
    with SessionLocal() as db:
        assert demo_chat.ensure(db) == demo
    convs = client.get("/conversations", headers=auth("teacher1")).json()
    assert convs[0]["id"] == demo and convs[0]["demo"] is True
    assert all(c["demo"] is False for c in convs[1:])
    msgs = client.get(f"/conversations/{demo}/messages", headers=auth("teacher1")).json()
    assert len(msgs) == len(demo_chat.SCRIPT) and all(m["raw_text"] for m in msgs)  # 원문 그대로 보임


def test_뽑기_전에_할_일_일정을_모두_비운다(client, auth, demo, engine):
    with engine.begin() as c:
        for st in ("candidate", "added", "done"):
            c.execute(text("INSERT INTO tasks (conversation_id, kind, title, status) VALUES (:c, 'todo', '전에 뽑은 것', :s)"),
                      {"c": demo, "s": st})
    r = client.post(f"/conversations/{demo}/close", json={"extract": True}, headers=auth("teacher1"))
    assert r.status_code == 202
    with engine.connect() as c:
        assert c.execute(text("SELECT count(*) FROM tasks WHERE conversation_id = :c"), {"c": demo}).scalar() == 0


def test_종료하고_시간이_지나면_다시_열_때_처음_상태로(client, auth, demo, engine):
    client.post(f"/conversations/{demo}/messages", json={"text": "시험 메시지"}, headers=auth("teacher1"))
    client.post(f"/conversations/{demo}/close", json={"extract": False}, headers=auth("teacher1"))
    assert client.get(f"/conversations/{demo}", headers=auth("teacher1")).json()["status"] == "closed"  # 아직 1분 안 됨
    with engine.begin() as c:
        c.execute(text("UPDATE conversations SET closed_at = now() - interval '5 minutes' WHERE id = :c"), {"c": demo})
    conv = client.get(f"/conversations/{demo}", headers=auth("teacher1")).json()
    assert conv["status"] == "open" and conv["extract"] is None
    msgs = client.get(f"/conversations/{demo}/messages", headers=auth("teacher1")).json()
    assert [m["raw_text"] for m in msgs] == [body for _, body, _ in demo_chat.SCRIPT]


def test_예시_방은_지울_수_없다(client, auth, demo):
    client.post(f"/conversations/{demo}/close", json={"extract": False}, headers=auth("teacher1"))
    assert client.delete(f"/conversations/{demo}", headers=auth("teacher1")).status_code == 409


def test_처음으로_버튼은_바로_처음_상태로_돌리고_할_일도_지운다(client, auth, demo, engine, ids):
    client.post(f"/conversations/{demo}/messages", json={"text": "시험 메시지"}, headers=auth("teacher1"))
    client.post(f"/conversations/{demo}/close", json={"extract": False}, headers=auth("teacher1"))
    with engine.begin() as c:
        c.execute(text("INSERT INTO tasks (conversation_id, kind, title, status) VALUES (:c, 'todo', '추가한 것', 'added')"),
                  {"c": demo})
    r = client.post(f"/conversations/{demo}/demo-reset", headers=auth("teacher1"))
    assert r.status_code == 200 and r.json()["status"] == "open"
    assert len(client.get(f"/conversations/{demo}/messages", headers=auth("teacher1")).json()) == len(demo_chat.SCRIPT)
    with engine.connect() as c:
        assert c.execute(text("SELECT count(*) FROM tasks WHERE conversation_id = :c"), {"c": demo}).scalar() == 0
    other = client.get("/conversations", headers=auth("teacher1")).json()
    normal = next((c for c in other if not c["demo"]), None)
    if normal:  # 예시 방이 아니면 404
        assert client.post(f"/conversations/{normal['id']}/demo-reset", headers=auth("teacher1")).status_code == 404


def test_동시에_되돌려도_대본은_한_벌만(client, auth, demo, engine):
    """방을 열 때 대화 · 메시지 요청이 동시에 와서 둘 다 되돌리면 대본이 두 벌 들어가던 문제"""
    from concurrent.futures import ThreadPoolExecutor
    client.post(f"/conversations/{demo}/close", json={"extract": False}, headers=auth("teacher1"))
    with engine.begin() as c:
        c.execute(text("UPDATE conversations SET closed_at = now() - interval '5 minutes' WHERE id = :c"), {"c": demo})
        conv = dict(c.execute(text("SELECT * FROM conversations WHERE id = :c"), {"c": demo}).mappings().first())

    def go(_):
        with SessionLocal() as db:
            return demo_chat.reset_if_stale(db, conv)

    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(go, range(4)))
    assert results.count(True) == 1
    def press(_):
        with SessionLocal() as db:
            demo_chat.reset(db, conv)

    with ThreadPoolExecutor(3) as pool:  # 「처음으로」를 겹쳐 눌러도
        list(pool.map(press, range(3)))
    with engine.connect() as c:
        assert c.execute(text("SELECT count(*) FROM messages WHERE conversation_id = :c"), {"c": demo}).scalar() \
            == len(demo_chat.SCRIPT)
