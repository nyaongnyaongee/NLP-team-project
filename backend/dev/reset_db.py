"""DB 를 완전히 비우고 시드를 다시 넣는다.   실행: cd backend && python3 dev/reset_db.py [--yes]   (Windows: py 대신 .venv\\Scripts\\python.exe)

public 스키마를 통째로 지운다 (계정 · 학생 · 대화 · 메시지 · 공지 · 민원 등 전부, 되돌릴 수 없음)
→ schema.sql 로 테이블을 다시 만든다 → app.db.seed 로 시드를 넣는다.
삭제와 테이블 만들기는 한 트랜잭션이라, 중간에 실패하면 예전 데이터가 그대로 남는다.
내 컴퓨터(localhost)의 DB 만 초기화한다. 먼저 서버(dev.py · 시연 서버)를 꺼야 한다.
--yes 를 붙이면 확인 질문을 건너뛴다.
"""
import os
import socket
import subprocess
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))
os.chdir(BACKEND)  # 설정이 .env 를 현재 폴더에서 읽는다

from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.engine import make_url  # noqa: E402

from app.core.config import settings  # noqa: E402

SCHEMA = BACKEND / "app" / "db" / "schema.sql"
LOCAL_HOSTS = {None, "", "localhost", "127.0.0.1", "::1"}


def server_running(port: int = 8000) -> bool:
    for family, host in ((socket.AF_INET, "127.0.0.1"), (socket.AF_INET6, "::1")):
        try:
            with socket.socket(family) as s:
                s.settimeout(0.3)
                if s.connect_ex((host, port)) == 0:
                    return True
        except OSError:  # IPv6 를 끈 컴퓨터
            pass
    return False


def main():
    if hasattr(sys.stdout, "reconfigure"):  # 한국어 Windows 콘솔에서 특수문자 때문에 죽지 않게
        sys.stdout.reconfigure(errors="replace")
        sys.stderr.reconfigure(errors="replace")
    url = make_url(settings.database_url)
    if url.host not in LOCAL_HOSTS or {"host", "hostaddr", "service"} & set(url.query):
        sys.exit("DATABASE_URL 이 내 컴퓨터(localhost)가 아닙니다. 실수를 막기 위해 초기화하지 않습니다.")
    if not url.database or url.database == "postgres":
        sys.exit("DATABASE_URL 의 DB 이름을 확인하세요 (관리용 'postgres' DB 는 초기화하지 않습니다).")
    if server_running():
        sys.exit("8000 번 포트에 서버가 켜져 있습니다. 서버를 끄고 다시 실행하세요.")

    print(f"초기화 대상: DB '{url.database}'  ({url.host or '로컬'}:{url.port or 5432})")
    print("이 DB 의 public 스키마에 있는 모든 데이터가 삭제되며 되돌릴 수 없습니다.")
    if "--yes" not in sys.argv:
        try:
            answer = input(f"계속하려면 DB 이름 '{url.database}' 을 입력하세요: ")
        except (EOFError, KeyboardInterrupt):
            answer = ""
        if answer.strip() != url.database:
            sys.exit("취소했습니다. 아무것도 바꾸지 않았습니다.")

    schema_sql = SCHEMA.read_text(encoding="utf-8")  # 지우기 전에 읽어 둔다
    engine = create_engine(url)
    try:
        raw = engine.raw_connection()
        try:
            cur = raw.cursor()
            cur.execute("SET LOCAL lock_timeout = '10s'")  # 다른 접속이 테이블을 잡고 있으면 기다리다 멈추지 않게
            cur.execute("DROP SCHEMA public CASCADE")
            cur.execute("CREATE SCHEMA public")
            cur.execute(schema_sql)
            raw.commit()
        except Exception:
            raw.rollback()
            raise
        finally:
            raw.close()
    except Exception as e:
        lines = str(e).strip().splitlines()
        sys.exit(f"초기화에 실패했습니다. 예전 데이터는 그대로입니다.\n  사유: {lines[0] if lines else type(e).__name__}")
    finally:
        engine.dispose()
    print("테이블을 다시 만들었습니다.")

    if subprocess.run([sys.executable, "-m", "app.db.seed"], cwd=BACKEND).returncode != 0:
        sys.exit("테이블은 만들었지만 시드 넣기에 실패했습니다. 원인을 고친 뒤 python -m app.db.seed 를 실행하세요.")
    print("초기화를 마쳤습니다.")


if __name__ == "__main__":
    main()
