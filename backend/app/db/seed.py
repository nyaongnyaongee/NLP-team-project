# 테스트 데이터 넣기  [어령]   실행: cd backend && python -m app.db.seed
# 여러 번 돌려도 된다: 없는 계정 · 학생만 더하고, 대화는 처음 만들 때만 넣는다.
# 학생: teacher1 반 = ai/sample_roster.json 앞 10명 (CLASS_SIZE, 가명처리 명단과 같은 이름). 예전 DB 의 대화 학생도 반에 넣는다.
# 가족: 학생 20명마다 학부모 계정 하나 (parent1 ↔ 박지민 … parent20 ↔ 홍은우, sample_roster.json 순서). 비밀번호 모두 test1234
# 학생 이름 = 학부모 성 + sample_roster.json 의 이름 (가명처리기는 성을 떼고 두 글자 이름으로 훑으므로 명단 파일은 이름만 둔다).
# 예전 DB 에 성 없이 들어간 학생 · 대화 이름은 돌릴 때 성 붙은 이름으로 바꾼다.
from sqlalchemy import text

from app.ai.roster import load_sample_roster
from app.core.auth import hash_password
from app.db.database import SessionLocal

# (학부모 login_id, 학부모 이름, 아이 이름). 학부모 이름에는 학생 이름이 들어가지 않게 골랐다 (가명처리가 헷갈리지 않게).
# parent2 「이도윤」 만 예외 — 예전부터 쓰던 계정이라 그대로 둠 (학생 「도윤」 = parent7 의 아이)
FAMILIES = [
    ("parent1", "박서연", "지민"), ("parent2", "이도윤", "민준"), ("parent3", "최은영", "현우"),
    ("parent4", "정민호", "수아"), ("parent5", "강지혜", "유나"), ("parent6", "조성민", "채원"),
    ("parent7", "윤미경", "도윤"), ("parent8", "장현철", "태호"), ("parent9", "임수진", "소율"),
    ("parent10", "한정우", "나윤"), ("parent11", "오세영", "예린"), ("parent12", "서동훈", "건우"),
    ("parent13", "신혜원", "서윤"), ("parent14", "권재석", "시우"), ("parent15", "황보람", "다은"),
    ("parent16", "안소희", "하린"), ("parent17", "송태준", "준서"), ("parent18", "류경아", "주원"),
    ("parent19", "전상훈", "지우"), ("parent20", "홍미라", "은우"),
]
assert [child for _, _, child in FAMILIES] == load_sample_roster(), "FAMILIES 아이 이름은 sample_roster.json 과 같은 순서여야 함"
USERS = [  # (role, name, login_id)
    ("teacher", "김민지", "teacher1"),
    *[("parent", name, login) for login, name, _ in FAMILIES],
    ("complaint_team", "정하은", "team1"),  # 민원대응팀 (신고 보고서 D 를 본다)
]
FULL = {child: parent_name[0] + child for _, parent_name, child in FAMILIES}  # 지민 → 박지민
SEED_CHILDREN = [(login, FULL[child]) for login, _, child in FAMILIES]  # 학부모 ↔ 아이 (성 붙은 이름)
DEMO_INVITE_CODE = "EUM2026"  # teacher1 반 초대 코드 (발표 화면에 띄울 것). 교사 「학생」 탭에도 보임
CLASS_SIZE = 10  # teacher1 반 학생 수 (시연에서 너무 많지 않게). 학부모 계정은 20개 그대로, 11번째부터는 아이 없음
FIRST_CONVERSATIONS = SEED_CHILDREN[:2]  # 처음 만들 때 대화 2개 (parent1 ↔ 지민, parent2 ↔ 민준)

with SessionLocal() as db:
    first_time = not db.execute(text("SELECT count(*) FROM users")).scalar()
    added = []
    for role, name, login in USERS:
        if db.execute(text("SELECT 1 FROM users WHERE login_id = :l"), {"l": login}).scalar():
            continue
        db.execute(
            text("INSERT INTO users (role, name, login_id, password_hash) VALUES (:r,:n,:l,:p)"),
            {"r": role, "n": name, "l": login, "p": hash_password("test1234")},
        )
        added.append(login)
    if first_time:
        ids = dict(db.execute(text("SELECT login_id, id FROM users")).all())
        for parent, student in FIRST_CONVERSATIONS:
            db.execute(
                text("INSERT INTO conversations (teacher_id, parent_id, student_name) VALUES (:t,:p,:s)"),
                {"t": ids["teacher1"], "p": ids[parent], "s": student},
            )
    teacher = db.execute(text("SELECT id FROM users WHERE login_id = 'teacher1'")).scalar()
    if db.execute(text("UPDATE users SET invite_code = :c WHERE id = :t AND invite_code IS NULL "
                       "AND NOT EXISTS (SELECT 1 FROM users WHERE invite_code = :c)"),
                  {"c": DEMO_INVITE_CODE, "t": teacher}).rowcount:
        added.append(f"초대 코드 {DEMO_INVITE_CODE}")
    renamed = 0
    for given, full in FULL.items():  # 예전 DB: 성 없는 이름 → 성 붙은 이름 (이미 성 붙은 학생이 있으면 그대로)
        renamed += db.execute(text(
            "UPDATE students SET name = :f WHERE teacher_id = :t AND name = :g "
            "AND NOT EXISTS (SELECT 1 FROM students WHERE teacher_id = :t AND name = :f)"),
            {"t": teacher, "g": given, "f": full}).rowcount
        db.execute(text("UPDATE conversations SET student_name = :f WHERE teacher_id = :t AND student_name = :g"),
                   {"t": teacher, "g": given, "f": full})
    names = [FULL[n] for n in load_sample_roster()[:CLASS_SIZE]] + [r[0] for r in db.execute(
        text("SELECT DISTINCT c.student_name FROM conversations c JOIN users p ON p.id = c.parent_id "
             "WHERE c.teacher_id = :t AND p.login_id <> 'demo-parent'"), {"t": teacher}).all()]  # 예시 방 학생은 반에 안 넣음
    new_students = 0
    for name in dict.fromkeys(names):
        new_students += db.execute(
            text("INSERT INTO students (teacher_id, name) VALUES (:t, :n) ON CONFLICT DO NOTHING"), {"t": teacher, "n": name},
        ).rowcount
    db.execute(text(  # 대화 ↔ 학생 잇기 (이름이 같으면)
        "UPDATE conversations c SET student_id = s.id FROM students s "
        "WHERE c.student_id IS NULL AND s.teacher_id = c.teacher_id AND s.name = c.student_name"))
    db.execute(text(  # 학생 ↔ 학부모: 이미 있는 대화에서
        "UPDATE students s SET parent_id = c.parent_id FROM conversations c "
        "WHERE s.parent_id IS NULL AND c.student_id = s.id"))
    linked = 0
    for parent, student in SEED_CHILDREN:  # 대화가 없어도 시드 학부모는 아이가 있게
        linked += db.execute(text("UPDATE students SET parent_id = (SELECT id FROM users WHERE login_id = :p) "
                        "WHERE teacher_id = :t AND name = :n AND parent_id IS NULL"), {"p": parent, "t": teacher, "n": student}).rowcount
    if len(added) > 4:  # 계정이 많으면 줄여서
        added = [f"계정 {len(added)}개 ({added[0]} … {added[-1]})"]
    if new_students:
        added.append(f"학생 {new_students}명")
    if linked:
        added.append(f"학생 ↔ 학부모 {linked}쌍")
    if renamed:
        added.append(f"학생 이름에 성 {renamed}명")
    db.commit()
    from app import demo_chat
    demo_chat.ensure(db)  # 시연용 예시 대화방이 없으면 만든다 (교사 목록 맨 위, 할 일 · 일정 추출 보여 주기)
    from app import demo_complaint
    demo_complaint.ensure(db)  # 시연용 예시 민원 (이미 신청된 이관 한 건, 보고서 포함)
    demo_complaint.ensure_candidate(db)  # 이관 신청을 직접 해 보는 예시 대화
    print("시드: " + (", ".join(added) + " 추가" if added else "이미 다 있음 (건너뜀)") + "  (비밀번호 모두 test1234)")
