"""시연 기록 지우기  [재관]

시연 QR 로 들어온 손님 학부모(login_id 'guest-…')가 남긴 것을 모두 지우고 예시만 남긴다. 교사 「학생」 탭의 버튼이 부른다.
지우는 것: 손님 학부모 · 그 자녀(학생 · 메모) · 그 대화 · 메시지 · 할 일 · 일정 · 공지 댓글, 예시가 아닌 민원 신청(채팅 · 읽음 함께),
           예시 민원에 새로 붙은 채팅, 교사가 직접 넣은 할 일 · 일정(대화 없는 것).
남기는 것: 시드 계정과 그 대화, 할 일 예시 방(처음 상태로 되돌림), 예시 민원 · 그 대화, 이관 신청 예시 대화, 공지 · Q&A.
"""
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import demo_chat, demo_complaint

GUEST = "guest-%"


def cleanup(db: Session) -> dict:
    """지운 개수를 돌려준다. 한 트랜잭션으로 지운 뒤 예시 방을 되돌린다."""
    room = demo_chat.ensure(db)
    case = demo_complaint.ensure(db)
    demo_complaint.ensure_candidate(db)

    guests = [r[0] for r in db.execute(text("SELECT id FROM users WHERE login_id LIKE :g"), {"g": GUEST}).all()]
    convs = [r[0] for r in db.execute(text("SELECT id FROM conversations WHERE parent_id = ANY(:g)"), {"g": guests}).all()]
    students = [r[0] for r in db.execute(text("SELECT id FROM students WHERE parent_id = ANY(:g)"), {"g": guests}).all()]

    # 민원: 예시 하나만 남기고, 예시에 시연 중 붙은 채팅 · 읽음도 처음대로
    cases = db.execute(text("DELETE FROM complaint_cases WHERE id IS DISTINCT FROM :c "
                            "OR parent_id = ANY(:g)"), {"c": case, "g": guests}).rowcount
    if case is not None:
        db.execute(text("DELETE FROM complaint_case_chat_messages WHERE case_id = :c AND body <> :b"),
                   {"c": case, "b": demo_complaint.TEAM_CHAT})
        db.execute(text("DELETE FROM complaint_case_chat_reads WHERE case_id = :c"), {"c": case})
    db.execute(text("DELETE FROM complaint_case_conversations WHERE conversation_id = ANY(:v)"), {"v": convs})

    tasks = db.execute(text("DELETE FROM tasks WHERE conversation_id = ANY(:v) OR conversation_id IS NULL"),
                       {"v": convs}).rowcount
    messages = db.execute(text("DELETE FROM messages WHERE conversation_id = ANY(:v)"), {"v": convs}).rowcount
    db.execute(text("DELETE FROM conversations WHERE id = ANY(:v)"), {"v": convs})
    db.execute(text("UPDATE conversations SET student_id = NULL WHERE student_id = ANY(:s)"), {"s": students})
    db.execute(text("DELETE FROM student_memos WHERE student_id = ANY(:s)"), {"s": students})
    db.execute(text("DELETE FROM students WHERE id = ANY(:s)"), {"s": students})
    db.execute(text("DELETE FROM notice_comments WHERE author_id = ANY(:g)"), {"g": guests})
    db.execute(text("DELETE FROM complaint_case_chat_reads WHERE user_id = ANY(:g)"), {"g": guests})
    db.execute(text("DELETE FROM users WHERE id = ANY(:g)"), {"g": guests})
    db.commit()

    if room is not None:  # 할 일 예시 방: 처음 상태(대본 메시지 · 열림 · 할 일 없음)로
        conv = db.execute(text("SELECT * FROM conversations WHERE id = :c"), {"c": room}).mappings().first()
        demo_chat.reset(db, conv, all_tasks=True)
    return {"parents": len(guests), "students": len(students), "conversations": len(convs),
            "messages": messages, "tasks": tasks, "complaints": cases}
