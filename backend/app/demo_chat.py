# 시연용 예시 대화방 (할 일 · 일정 추출을 보여 주는 방). 교사 목록 맨 위에 고정된다.
"""여러 사람이 같은 교사 계정으로 돌아가며 눌러도 늘 같은 과정 · 결과 한 벌만 남게 한다.

- 예시 방 = 학부모가 시연용 계정(DEMO_LOGIN)인 대화. 그 계정으로는 로그인할 수 없다 (비밀번호 무작위).
- 만들기: ensure(db) — 시연 서버(app.server)가 켜질 때 · 시드가 돌 때. 테스트 DB 에는 만들지 않는다.
- 뽑기(종료하고 뽑기 · 다시 뽑기) 직전에 이 방의 할 일 · 일정을 전부 지운다 → 투두리스트 · 캘린더에 늘 한 벌만.
- 「처음으로」 버튼(POST /conversations/{id}/demo-reset)으로 언제든 처음 상태로.
- 종료하고 RESET_AFTER 가 지난 뒤 누가 방을 열면 처음 상태로 되돌린다 (열린 대화 + 대본 메시지만, 시각은 지금 기준).
  후보는 지우고, 이미 추가한 할 일 · 일정은 다음 뽑기 때 지운다 (그 사이 투두리스트에는 한 벌이 남아 있다).
"""
import json
import secrets
from datetime import timedelta

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.auth import hash_password

DEMO_LOGIN = "demo-parent"
DEMO_PARENT = "송지원"
DEMO_STUDENT = "송하람"
TEACHER_LOGIN = "teacher1"
RESET_AFTER = timedelta(seconds=60)

# (누가, 글, 지금보다 몇 분 전). 학부모 글은 정제가 필요 없는 평범한 글이라 교사에게 원문 그대로 보인다.
SCRIPT = [  # 뽑으면 할 일 하나(동의서 보내기 · 내일) + 일정 하나(상담 · 다음 주 목요일 오후 4시)
    ("parent", "선생님 안녕하세요, 하람이 엄마예요. 다음 주 목요일 오후 4시에 상담 가능할까요?", 30),
    ("teacher", "네 어머님, 다음 주 목요일 오후 4시에 교실에서 뵐게요.", 26),
    ("parent", "감사해요! 그리고 하람이가 체험학습 동의서를 잃어버렸대요. 한 장 더 보내 주실 수 있을까요?", 22),
    ("teacher", "네, 내일 알림장에 한 장 넣어 보낼게요.", 18),
]
SUMMARY = "상담 일정 · 체험학습 동의서 한 장 더 요청"

_parent_id: int | None = None


def demo_parent_id(db: Session) -> int | None:
    global _parent_id
    if _parent_id is None:
        _parent_id = db.execute(text("SELECT id FROM users WHERE login_id = :l"), {"l": DEMO_LOGIN}).scalar()
    return _parent_id


def is_demo(db: Session, conv) -> bool:
    pid = demo_parent_id(db)
    return pid is not None and conv["parent_id"] == pid


def ensure(db: Session) -> int | None:
    """예시 방이 없으면 만든다 (교사 teacher1 이 없으면 아무것도 안 함). 예시 방 번호를 돌려준다."""
    teacher = db.execute(text("SELECT id FROM users WHERE login_id = :l"), {"l": TEACHER_LOGIN}).scalar()
    if teacher is None:
        return None
    parent = db.execute(text("SELECT id FROM users WHERE login_id = :l"), {"l": DEMO_LOGIN}).scalar()
    if parent is None:
        parent = db.execute(
            text("INSERT INTO users (role, name, login_id, password_hash) VALUES ('parent', :n, :l, :p) RETURNING id"),
            {"n": DEMO_PARENT, "l": DEMO_LOGIN, "p": hash_password(secrets.token_urlsafe(24))},
        ).scalar()
    conv = db.execute(text("SELECT id FROM conversations WHERE teacher_id = :t AND parent_id = :p ORDER BY id LIMIT 1"),
                      {"t": teacher, "p": parent}).scalar()
    if conv is None:
        conv = db.execute(
            text("INSERT INTO conversations (teacher_id, parent_id, student_name) VALUES (:t, :p, :s) RETURNING id"),
            {"t": teacher, "p": parent, "s": DEMO_STUDENT},
        ).scalar()
        _write_script(db, conv, teacher, parent)
    db.commit()
    return conv


def _write_script(db: Session, conv_id: int, teacher: int, parent: int) -> None:
    """메시지를 지우고 대본을 다시 쓴다 (시각은 지금 기준 → 「다음 주 수요일」이 늘 시연 날 기준)."""
    db.execute(text("DELETE FROM messages WHERE conversation_id = :c"), {"c": conv_id})
    first_parent = True
    for who, body, minutes_ago in SCRIPT:
        if who == "teacher":
            db.execute(text("INSERT INTO messages (conversation_id, sender_id, raw_text, status, created_at) "
                            "VALUES (:c, :s, :r, 'skip', now() - make_interval(mins => :m))"),
                       {"c": conv_id, "s": teacher, "r": body, "m": minutes_ago})
            continue
        analysis = {"topic": "일정 · 행사 · 공지", "abusive": False, "requests": [], "threats": [], "deadline": None}
        if first_parent:
            analysis["summary"] = SUMMARY
            first_parent = False
        db.execute(text("INSERT INTO messages (conversation_id, sender_id, raw_text, status, needs_refinement, analysis, "
                        "created_at) VALUES (:c, :s, :r, 'done', false, CAST(:a AS JSONB), "
                        "now() - make_interval(mins => :m))"),
                   {"c": conv_id, "s": parent, "r": body, "a": json.dumps(analysis, ensure_ascii=False), "m": minutes_ago})
    db.execute(text("UPDATE conversations SET teacher_read_id = (SELECT max(id) FROM messages WHERE conversation_id = :c), "
                    "parent_read_id = (SELECT max(id) FROM messages WHERE conversation_id = :c) WHERE id = :c"),
               {"c": conv_id})


def clear_tasks(db: Session, conv) -> None:
    """뽑기 직전: 이 방에서 나온 할 일 · 일정을 상태와 상관없이 모두 지운다 (투두리스트 · 캘린더에 한 벌만)."""
    db.execute(text("DELETE FROM tasks WHERE conversation_id = :c"), {"c": conv["id"]})
    db.commit()


def _lock(db: Session, conv_id: int):
    """예시 방 줄을 잠근다 (트랜잭션이 끝날 때까지). 방을 열 때 대화 · 메시지 요청이 동시에 와도 되돌리기가 한 번만 돌게."""
    return db.execute(text("SELECT status, closed_at IS NULL OR closed_at < now() - make_interval(secs => :s) AS stale "
                           "FROM conversations WHERE id = :c FOR UPDATE"),
                      {"c": conv_id, "s": RESET_AFTER.total_seconds()}).mappings().first()


def reset_if_stale(db: Session, conv) -> bool:
    """종료하고 RESET_AFTER 가 지났으면 처음 상태로. 되돌렸으면 True.
    잠근 뒤에 다시 본다: 먼저 들어온 요청이 이미 되돌렸으면(열린 대화) 건너뛴다."""
    if conv["status"] != "closed":
        return False
    row = _lock(db, conv["id"])
    if row is None or row["status"] != "closed" or not row["stale"]:
        db.commit()  # 잠금 풀기
        return False
    reset(db, conv, all_tasks=False, locked=True)
    return True


def reset(db: Session, conv, all_tasks: bool = True, locked: bool = False) -> None:
    """처음 상태로: 열린 대화 + 대본 메시지만. all_tasks 면 추가한 할 일 · 일정까지 지운다 (「처음으로」 버튼),
    아니면 후보만 (자동 되돌리기 — 추가한 것은 다음 뽑기 때 지운다). 줄을 잠그고 해서 겹쳐 눌러도 대본은 한 벌."""
    if not locked:
        _lock(db, conv["id"])
    statuses = "" if all_tasks else " AND status = 'candidate'"
    db.execute(text(f"DELETE FROM tasks WHERE conversation_id = :c{statuses}"), {"c": conv["id"]})
    _write_script(db, conv["id"], conv["teacher_id"], conv["parent_id"])
    db.execute(text("UPDATE conversations SET status = 'open', extract = NULL, closed_at = NULL, "
                    "teacher_deleted_at = NULL, parent_deleted_at = NULL WHERE id = :c"), {"c": conv["id"]})
    db.commit()
