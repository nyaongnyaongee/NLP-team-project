"""시연 기록 지우기: 손님 학부모가 남긴 것은 다 지우고, 시드 대화 · 예시는 남긴다"""
import pytest
from sqlalchemy import text

from app import demo_chat

pytestmark = pytest.mark.usefixtures("clean_messages")


@pytest.fixture
def invite(engine, ids):
    with engine.begin() as c:
        c.execute(text("UPDATE users SET invite_code = 'CLEAN1' WHERE id = :t"), {"t": ids["teacher1"]})
    demo_chat._parent_id = None
    yield
    with engine.begin() as c:  # 지우기가 만들어 둔 예시(할 일 예시 방 등)도 다른 시험에 안 보이게
        keep = {"a": ids["conv_parent1"], "b": ids["conv_parent2"]}
        c.execute(text("DELETE FROM complaint_cases"))
        c.execute(text("DELETE FROM tasks WHERE conversation_id NOT IN (:a, :b)"), keep)
        c.execute(text("DELETE FROM messages WHERE conversation_id NOT IN (:a, :b)"), keep)
        c.execute(text("UPDATE conversations SET student_id = NULL"))
        c.execute(text("DELETE FROM conversations WHERE id NOT IN (:a, :b)"), keep)
        c.execute(text("DELETE FROM users WHERE login_id = :l"), {"l": demo_chat.DEMO_LOGIN})
        c.execute(text("UPDATE users SET invite_code = NULL"))
        c.execute(text("DELETE FROM students"))
    demo_chat._parent_id = None


def test_손님이_남긴_것만_지운다(client, auth, engine, ids, invite):
    j = client.post("/auth/join", json={"invite_code": "CLEAN1", "student_name": "나손님", "parent_name": "손보호"}).json()
    guest = {"Authorization": "Bearer " + j["token"]}
    sid = client.get("/conversations/startable", headers=guest).json()[0]["student_id"]
    conv = client.post("/conversations/start", json={"student_id": sid}, headers=guest).json()["id"]
    client.post(f"/conversations/{conv}/messages", json={"text": "안녕하세요"}, headers=guest)
    client.post(f"/conversations/{ids['conv_parent1']}/messages", json={"text": "시드 대화"}, headers=auth("parent1"))

    assert client.post("/demo/cleanup", headers=auth("parent1")).status_code == 403
    r = client.post("/demo/cleanup", headers=auth("teacher1"))
    assert r.status_code == 200
    got = r.json()
    assert (got["parents"], got["students"], got["conversations"], got["messages"]) == (1, 1, 1, 1)

    with engine.begin() as c:
        assert c.execute(text("SELECT count(*) FROM users WHERE login_id LIKE 'guest-%'")).scalar() == 0
        assert c.execute(text("SELECT count(*) FROM conversations WHERE id = :c"), {"c": conv}).scalar() == 0
        assert c.execute(text("SELECT count(*) FROM students WHERE name = '나손님'")).scalar() == 0
        # 시드 대화와 그 메시지는 그대로
        assert c.execute(text("SELECT count(*) FROM messages WHERE conversation_id = :c"),
                         {"c": ids["conv_parent1"]}).scalar() == 1
    assert client.get("/conversations", headers=guest).status_code == 401  # 손님 토큰은 더 못 씀

    # 아무것도 없을 때 다시 눌러도 된다
    again = client.post("/demo/cleanup", headers=auth("teacher1")).json()
    assert again["parents"] == 0
