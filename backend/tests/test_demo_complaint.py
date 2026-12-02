"""시연용 예시 민원 — 이미 신청된 이관 한 건, 보고서 인용이 실제 메시지를 가리키고 교사가 내역을 볼 수 있다"""
import pytest
from sqlalchemy import text

from app import demo_complaint
from app.core.auth import hash_password
from app.db.database import SessionLocal

pytestmark = pytest.mark.usefixtures("clean_messages")


@pytest.fixture
def case(engine, ids):
    made = []
    with engine.begin() as c:
        for role, name, login in [("parent", "최은영", "parent3"), ("complaint_team", "정하은", "team1"),
                                  ("parent", "정민호", "parent4")]:
            if not c.execute(text("SELECT 1 FROM users WHERE login_id = :l"), {"l": login}).scalar():
                c.execute(text("INSERT INTO users (role, name, login_id, password_hash) VALUES (:r, :n, :l, :p)"),
                          {"r": role, "n": name, "l": login, "p": hash_password("pw1234")})
                made.append(login)
    with SessionLocal() as db:
        case_id = demo_complaint.ensure(db)
        candidate = demo_complaint.ensure_candidate(db)
    yield case_id
    with engine.begin() as c:
        conv = c.execute(text("SELECT conversation_id FROM complaint_case_conversations WHERE case_id = :i"),
                         {"i": case_id}).scalar()
        c.execute(text("DELETE FROM complaint_cases WHERE id IN (SELECT case_id FROM complaint_case_conversations "
                       "WHERE conversation_id IN (:a, :b))"), {"a": conv, "b": candidate})
        for cid in (conv, candidate):
            c.execute(text("DELETE FROM messages WHERE conversation_id = :c"), {"c": cid})
            c.execute(text("DELETE FROM conversations WHERE id = :c"), {"c": cid})
        for login in made:
            c.execute(text("DELETE FROM users WHERE login_id = :l"), {"l": login})


def test_예시_민원은_한_번만_만들고_교사가_내역을_본다(client, auth, case, engine):
    with SessionLocal() as db:
        assert demo_complaint.ensure(db) == case
    mine = client.get("/complaints", headers=auth("teacher1")).json()
    assert [c["id"] for c in mine if c["id"] == case] == [case]
    detail = client.get(f"/complaints/{case}", headers=auth("teacher1")).json()
    assert detail["status"] == "in_progress" and detail["reason"] == demo_complaint.REASON
    msgs = detail["conversations"][0]["messages"]
    assert len(msgs) == len(demo_complaint.SCRIPT)
    texts = [m["text"] for m in msgs]
    assert "씨발 진짜" not in " ".join(t or "" for t in texts) and "차단된 메시지입니다" in texts  # 교사에겐 정제 · 차단
    # 근거 대화는 교사 목록에 안 보인다
    assert case not in [c["id"] for c in client.get("/conversations", headers=auth("teacher1")).json()]


def test_보고서_인용은_실제_메시지_원문을_가리킨다(case, engine):
    with engine.connect() as c:
        report = c.execute(text("SELECT report FROM complaint_cases WHERE id = :i"), {"i": case}).scalar()
        evidence = [e for k in ("reason_evidence", "rude_evidence") for e in report[k]]
        evidence += [e for d in report["repeated_demands"] for e in d["evidence"]]
        assert evidence
        for e in evidence:
            raw = c.execute(text("SELECT raw_text FROM messages WHERE id = :i AND conversation_id = :c"),
                            {"i": e["message_id"], "c": e["conversation_id"]}).scalar()
            assert raw and e["quote"] in raw


def test_이관_신청_예시_대화는_목록에_보이고_여러_번_신청해도_한_건만(client, auth, case):
    with SessionLocal() as db:
        cid = demo_complaint.candidate_conversation_id(db)
        assert demo_complaint.ensure_candidate(db) == cid
    assert cid in [c["id"] for c in client.get("/conversations", headers=auth("teacher1")).json()]
    first = client.post("/complaints", json={"conversation_ids": [cid], "reason": "첫 번째"}, headers=auth("teacher1"))
    second = client.post("/complaints", json={"conversation_ids": [cid], "reason": "두 번째"}, headers=auth("teacher1"))
    assert first.status_code == second.status_code == 202
    mine = client.get("/complaints", headers=auth("teacher1")).json()
    with_candidate = [c for c in mine if cid in c["conversation_ids"]]
    assert [c["reason"] for c in with_candidate] == ["두 번째"]
    assert case in [c["id"] for c in mine]  # 이미 신청된 예시 민원은 그대로
