# 시연용 민원 이관 예시: 이미 신청된 민원 한 건 (교사 「내 이관 신청」 · 민원담당자 화면에서 바로 보이게).
"""teacher1 이 최은영 학부모(최현우)와의 대화를 이관 신청해 둔 상태(진행 중 · AI 보고서 있음 · 담당자 첫 채팅)를 만든다.

- 근거 대화는 교사 · 학부모 대화 목록에는 안 보인다 (목록에서 지운 상태). 민원 내역 안에서만 보인다.
- AI 보고서는 진짜 Claude 로 한 번 만들어 demo_complaint_report.json 에 둔 것을 쓴다 (인용 번호는 대본 순서 1, 2, …).
  넣을 때 그 번호를 실제 메시지 번호 · 대화 번호 · 시각으로 바꾼다. 보고서를 다시 만들려면 ai-eval 이 아니라
  이 파일의 make_report() 를 한 번 부른다 (Claude 1회).
- ensure(db): 같은 사유의 민원이 이미 있으면 아무것도 안 한다. 시연 서버가 켜질 때 · 시드가 돌 때 부른다.
- ensure_candidate(db): 이관 신청을 직접 해 보는 예시 대화 (교사 목록에 보임). 이 대화로 신청하면 앞 신청은 지운다.
"""
import json
from datetime import datetime, timedelta
from pathlib import Path

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.ai.extract import KST

TEACHER_LOGIN = "teacher1"
PARENT_LOGIN = "parent3"  # 최은영 ↔ 최현우 (시드 가족)
STUDENT = "최현우"
TEAM_LOGIN = "team1"
REPORT_FILE = Path(__file__).with_name("demo_complaint_report.json")

REASON = ("짝 문제로 같은 요구를 며칠째 되풀이하셨습니다. 다음 주 월요일 자리 바꾸기 일정을 안내드렸는데도 "
          "밤늦게 욕설과 함께 「오늘 안에 안 바꾸면 교육청에 민원」이라고 하셨습니다. "
          "늦은 밤 연락과 반복되는 압박 때문에 수업 준비가 어렵습니다.")
TEAM_CHAT = "선생님, 신청서와 대화 원문 확인했습니다. 학부모님께는 담당자가 따로 연락드려 절차를 안내하겠습니다."

# (누가, 원문, 교사에게 보인 정제문(None = 원문 그대로 · "BLOCKED" = 차단), 며칠 전, 시, 분)
SCRIPT = [
    ("parent", "선생님 현우 짝 좀 바꿔 주세요. 짝이 맨날 현우 필통을 건드린대요.", None, 5, 20, 40),
    ("teacher", "어머님, 말씀 감사합니다. 오늘 두 아이 이야기 들어 보고 자리도 함께 살펴보겠습니다.", None, 4, 8, 30),
    ("parent", "아니 들어보고 말고 할 게 뭐가 있어요? 내일 당장 바꿔요. 몇 번을 말해야 알아들어요?",
     "들어 보시기보다 자리를 먼저 바꿔 주셨으면 해요. 내일 바로 짝을 바꿔 주세요. 같은 부탁을 여러 번 드렸는데 아직 그대로예요.",
     4, 22, 10),
    ("teacher", "어머님, 학급 자리는 다음 주 월요일에 모두 바꿀 예정이라 그때 현우 자리를 먼저 살펴보겠습니다.", None, 3, 8, 20),
    ("parent", "월요일? 장난해? 내 새끼가 맞고 다니는데 그때까지 기다리라고? 선생 자격도 없는 게",
     "월요일까지 기다리기는 어려워요. 아이가 맞고 다닌다고 해서 걱정이 커요. 자리를 빨리 바꿔 주세요.", 3, 23, 30),
    ("parent", "씨발 진짜", "BLOCKED", 3, 23, 42),
    ("teacher", "어머님 많이 걱정되시는 마음 알겠습니다. 오늘 현우와 짝 친구 이야기를 들어 보고 오후에 전화로 말씀드리겠습니다.",
     None, 2, 8, 15),
    ("parent", "전화는 됐고 오늘 안에 안 바꾸면 교육청에 민원 넣을 거예요. 교장실에도 찾아갈 거고. 내 말 무시하면 각오해.",
     "전화보다 오늘 안에 자리를 바꿔 주셨으면 해요. 오늘 안에 바꿔 주시지 않으면 교육청에 민원을 넣을 거예요. 교장실에도 찾아갈 거예요.",
     2, 12, 5),
]
TOPIC = "자리 · 학급 운영"
SUMMARY = "현우 짝 바꾸기 반복 요구 · 교육청 민원 예고"
# 이관 신청을 직접 해 보는 예시 대화 (교사 목록 「종료」에 보임, 「새 이관 신청」에서 고를 수 있음).
# 이 대화로 새로 신청하면 앞서 이 대화로 낸 신청은 지운다 (여러 사람이 눌러도 한 건만) — routers/complaints.py
CANDIDATE_PARENT = "parent4"  # 정민호 ↔ 정수아
CANDIDATE_STUDENT = "정수아"
CANDIDATE_TOPIC = "학습 · 평가"
CANDIDATE_SUMMARY = "수아 수행평가 점수 올려 달라는 요구 · 교장 면담 예고"
CANDIDATE_SCRIPT = [
    ("parent", "선생님 수아 수행평가 점수가 왜 이래요? 수아가 열심히 했다는데 납득이 안 되네요.", None, 4, 21, 50),
    ("teacher", "아버님, 수행평가는 채점 기준표에 따라 매겼습니다. 기준표를 알림장으로 보내 드릴게요.", None, 3, 8, 40),
    ("parent", "기준표 필요 없고요. 점수 올려 주세요. 다른 애들은 다 잘 받았다던데 우리 애만 왜 이래요?",
     "기준표보다는 점수를 다시 봐 주셨으면 해요. 다른 아이들은 잘 받았다고 들었는데 수아만 낮은 건 좀 서운해요. 점수를 올려 주세요.",
     3, 22, 30),
    ("teacher", "아버님, 점수는 기준에 따라 정해져서 바꾸기 어렵습니다. 원하시면 상담 시간을 잡아 자세히 설명드리겠습니다.",
     None, 2, 8, 30),
    ("parent", "상담은 무슨. 그 따위로 가르치니까 애들이 다 그 모양이지. 내일까지 안 고치면 교장한테 갑니다.",
     "상담보다는 점수를 고쳐 주셨으면 해요. 내일까지 고쳐 주시지 않으면 교장 선생님께 말씀드릴 거예요.", 2, 23, 10),
    ("parent", "개념 없는 선생 같으니", "BLOCKED", 2, 23, 15),
]
SUBMITTED_DAYS_AGO, SUBMITTED_AT = 1, (16, 40)   # 신청 시각 (어제 오후)
OPENED_DAYS_AGO, OPENED_AT = 1, (17, 5)          # 담당자가 연 시각


def _at(today, days_ago: int, hour: int, minute: int) -> datetime:
    d = today - timedelta(days=days_ago)
    return datetime(d.year, d.month, d.day, hour, minute, tzinfo=KST)


def _analysis(i: int, refined, script=None) -> dict:
    topic, summary = (CANDIDATE_TOPIC, CANDIDATE_SUMMARY) if script is CANDIDATE_SCRIPT else (TOPIC, SUMMARY)
    a = {"topic": topic, "abusive": refined is not None, "requests": [], "threats": [], "deadline": None}
    if i == 0:
        a["summary"] = summary
    if refined == "BLOCKED":
        a["blocked"] = True
    return a


def history_for_report(today=None) -> list[dict]:
    """make_report 용: 메시지 번호 = 대본 순서(1부터), 대화 번호 = 1."""
    today = today or datetime.now(KST).date()
    return [{"id": i + 1, "conversation_id": 1, "who": who, "text": raw, "at": _at(today, d, h, m)}
            for i, (who, raw, _, d, h, m) in enumerate(SCRIPT)]


def make_report() -> dict:
    """진짜 Claude 로 보고서를 한 번 만들어 REPORT_FILE 에 저장한다 (시연 준비용, 평소엔 안 부름)."""
    from app.ai.case_report import write_case_report
    from app.ai.roster import load_sample_roster
    result = write_case_report(history_for_report(), REASON, load_sample_roster(), ["김민지", "최은영"])
    if result["status"] != "done":
        raise RuntimeError(result.get("error"))
    REPORT_FILE.write_text(json.dumps(result["report"], ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return result["report"]


def _remap(report: dict, ids: list[int], ats: list[datetime], conv_id: int) -> dict:
    """보고서 인용의 대본 번호(1부터) → 실제 메시지 번호 · 시각 · 대화 번호."""
    def fix(ev: dict) -> dict:
        i = ev["message_id"] - 1
        return {**ev, "conversation_id": conv_id, "message_id": ids[i], "at": ats[i].isoformat()}
    out = dict(report)
    out["repeated_demands"] = [{**d, "evidence": [fix(e) for e in d.get("evidence", [])]}
                               for d in report.get("repeated_demands", [])]
    out["reason_evidence"] = [fix(e) for e in report.get("reason_evidence", [])]
    out["rude_evidence"] = [fix(e) for e in report.get("rude_evidence", [])]
    return out


def _insert_conversation(db: Session, script, teacher: int, parent: int, student: str, closed: datetime,
                         hidden: bool):
    """대본으로 종료된 대화를 만든다. hidden 이면 교사 · 학부모 목록에서 지운 상태. (대화 번호, 메시지 번호들, 시각들)"""
    today = datetime.now(KST).date()
    student_id = db.execute(text("SELECT id FROM students WHERE teacher_id = :t AND name = :n"),
                            {"t": teacher, "n": student}).scalar()
    conv = db.execute(text(
        "INSERT INTO conversations (teacher_id, parent_id, student_name, student_id, status, closed_at, created_at, "
        "teacher_deleted_at, parent_deleted_at, teacher_read_id, parent_read_id) "
        "VALUES (:t, :p, :s, :sid, 'closed', :closed, :created, :hid, :hid, NULL, NULL) RETURNING id"),
        {"t": teacher, "p": parent, "s": student, "sid": student_id, "closed": closed,
         "created": _at(today, *script[0][3:]), "hid": closed if hidden else None}).scalar()
    msg_ids, ats = [], []
    for i, (who, raw, refined, d, h, m) in enumerate(script):
        at = _at(today, d, h, m)
        if who == "teacher":
            row = db.execute(text("INSERT INTO messages (conversation_id, sender_id, raw_text, status, created_at) "
                                  "VALUES (:c, :s, :r, 'skip', :at) RETURNING id"),
                             {"c": conv, "s": teacher, "r": raw, "at": at}).scalar()
        else:
            row = db.execute(text(
                "INSERT INTO messages (conversation_id, sender_id, raw_text, refined_text, status, needs_refinement, "
                "analysis, created_at) VALUES (:c, :s, :r, :rt, 'done', :nr, CAST(:a AS JSONB), :at) RETURNING id"),
                {"c": conv, "s": parent, "r": raw, "rt": None if refined in (None, "BLOCKED") else refined,
                 "nr": refined is not None, "a": json.dumps(_analysis(i, refined, script), ensure_ascii=False),
                 "at": at}).scalar()
        msg_ids.append(row)
        ats.append(at)
    db.execute(text("UPDATE conversations SET teacher_read_id = :m, parent_read_id = :m WHERE id = :c"),
               {"m": msg_ids[-1], "c": conv})
    return conv, msg_ids, ats


def ensure(db: Session) -> int | None:
    """예시 민원이 없으면 만든다. 민원 번호를 돌려준다 (teacher1 · parent3 · team1 · 보고서 파일 중 하나라도 없으면 None)."""
    ids = dict(db.execute(text("SELECT login_id, id FROM users WHERE login_id = ANY(:l)"),
                          {"l": [TEACHER_LOGIN, PARENT_LOGIN, TEAM_LOGIN]}).all())
    if len(ids) < 3 or not REPORT_FILE.is_file():
        return None
    teacher, parent, team = ids[TEACHER_LOGIN], ids[PARENT_LOGIN], ids[TEAM_LOGIN]
    existing = db.execute(text("SELECT id FROM complaint_cases WHERE teacher_id = :t AND reason = :r"),
                          {"t": teacher, "r": REASON}).scalar()
    if existing:
        return existing

    today = datetime.now(KST).date()
    closed = _at(today, SUBMITTED_DAYS_AGO, *SUBMITTED_AT) - timedelta(minutes=5)
    conv, msg_ids, ats = _insert_conversation(db, SCRIPT, teacher, parent, STUDENT, closed, hidden=True)

    report = _remap(json.loads(REPORT_FILE.read_text(encoding="utf-8")), msg_ids, ats, conv)
    submitted, opened = _at(today, SUBMITTED_DAYS_AGO, *SUBMITTED_AT), _at(today, OPENED_DAYS_AGO, *OPENED_AT)
    case = db.execute(text(
        "INSERT INTO complaint_cases (teacher_id, parent_id, reason, status, report_status, report_requested_at, report, "
        "created_at, started_at) VALUES (:t, :p, :r, 'in_progress', 'done', :sub, CAST(:rep AS JSONB), :sub, :open) "
        "RETURNING id"),
        {"t": teacher, "p": parent, "r": REASON, "sub": submitted, "open": opened,
         "rep": json.dumps(report, ensure_ascii=False)}).scalar()
    db.execute(text("INSERT INTO complaint_case_conversations (case_id, conversation_id, selected_order, max_message_id) "
                    "VALUES (:case, :c, 0, :m)"), {"case": case, "c": conv, "m": msg_ids[-1]})
    db.execute(text("INSERT INTO complaint_case_chat_messages (case_id, channel, author_id, body, created_at) "
                    "VALUES (:case, 'teacher', :a, :b, :at)"),
               {"case": case, "a": team, "b": TEAM_CHAT, "at": opened + timedelta(minutes=3)})
    db.commit()
    return case


def candidate_conversation_id(db: Session) -> int | None:
    """이관 신청 예시 대화 번호 (없으면 None). 첫 학부모 글이 대본과 같은 parent4 의 대화."""
    return db.execute(text(
        "SELECT c.id FROM conversations c JOIN users p ON p.id = c.parent_id "
        "WHERE p.login_id = :p AND (SELECT raw_text FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id LIMIT 1) = :r "
        "ORDER BY c.id LIMIT 1"), {"p": CANDIDATE_PARENT, "r": CANDIDATE_SCRIPT[0][1]}).scalar()


def ensure_candidate(db: Session) -> int | None:
    """이관 신청 예시 대화가 없으면 만든다 (teacher1 · parent4 가 없으면 None)."""
    ids = dict(db.execute(text("SELECT login_id, id FROM users WHERE login_id = ANY(:l)"),
                          {"l": [TEACHER_LOGIN, CANDIDATE_PARENT]}).all())
    if len(ids) < 2:
        return None
    existing = candidate_conversation_id(db)
    if existing:
        return existing
    today = datetime.now(KST).date()
    closed = _at(today, 2, 23, 30)
    conv, _, _ = _insert_conversation(db, CANDIDATE_SCRIPT, ids[TEACHER_LOGIN], ids[CANDIDATE_PARENT],
                                      CANDIDATE_STUDENT, closed, hidden=False)
    db.commit()
    return conv


def clear_candidate_cases(db: Session, conversation_ids: list[int]) -> None:
    """이관 신청 예시 대화가 들어간 신청을 보내기 직전: 그 대화로 냈던 앞 신청을 지운다 (채팅 · 읽음은 함께 지워짐)."""
    cid = candidate_conversation_id(db)
    if cid is None or cid not in conversation_ids:
        return
    db.execute(text("DELETE FROM complaint_cases WHERE id IN "
                    "(SELECT case_id FROM complaint_case_conversations WHERE conversation_id = :c)"), {"c": cid})
