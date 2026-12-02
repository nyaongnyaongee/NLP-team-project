# start-demo.ps1 옵션

옵션을 하나도 주지 않으면 예전과 같게 동작합니다 (DB 그대로, tailscale serve, 있는 dist 그대로, 정제는 현재 설정을 따름).
여러 옵션을 함께 쓸 수 있고, 값은 대소문자를 구분하지 않습니다.

| 옵션      | 값                | 설명                                                         |
| --------- | ----------------- | ------------------------------------------------------------ |
| `-Db`     | `Keep` (기본)     | DB 를 그대로 씁니다.                                         |
|           | `Setup`           | DB · 테이블 만들기/업그레이드 + 시드 계정 넣기. 이미 있으면 건너뛰고 데이터는 지우지 않습니다. |
|           | `Reset`           | DB 의 **모든 데이터를 지우고** 테이블 · 시드를 다시 만듭니다. DB 이름을 직접 입력해야 진행됩니다 (`backend\dev\reset_db.py`). |
| `-Mode`   | `Serve` (기본)    | tailscale serve. 같은 tailnet 기기만 접속합니다.             |
|           | `Local`           | 이 PC 에서만 (`http://127.0.0.1:8000`). Tailscale 을 쓰지 않습니다. 폰은 접속되지 않습니다. |
|           | `Funnel`          | tailscale funnel. 인터넷 누구나 접속합니다. `-Funnel` 만 써도 같습니다. |
| `-Refine` | `On` / `Off`      | AI 정제(Claude 호출)를 켜거나 끕니다. 안 주면 환경 변수 → `backend\.env` 의 `REFINE_ENABLED` → 기본값(켜짐) 순서로 따릅니다. `On` 인데 `ANTHROPIC_API_KEY` 가 없으면 중단합니다. |
| `-Dist`   | `Existing` (기본) | 있는 `frontend\dist` 를 그대로 씁니다.                       |
|           | `Build`           | `npm run build` 를 한 뒤 씁니다. `-Build` 만 써도 같습니다.  |
| `-Stop`   |                   | 서버와 공개 주소를 끕니다.                                   |

```powershell
# 예 1: 이 PC 에서만, 정제 끄고, 있는 화면 그대로
powershell -ExecutionPolicy Bypass -File deploy\start-demo.ps1 -Mode Local -Refine Off

# 예 2: DB 를 새로 만들고 공개 QR 시연 (정제 켬, 화면 새로 빌드)
powershell -ExecutionPolicy Bypass -File deploy\start-demo.ps1 -Db Reset -Mode Funnel -Refine On -Dist Build
```

```
# DB setup, Funnel
powershell -ExecutionPolicy Bypass -File deploy\start-demo.ps1 -Db Setup -Mode Funnel -Refine On -Dist Build
```



알아 둘 것:

- `-Refine Off` 로 켜면 시연 서버에는 정제 스위치가 없어서 켜 두는 동안 바꿀 수 없습니다 (끄고 다시 실행).
- `-Db Reset` 뒤에는 사용자 번호가 다시 시작됩니다. 이전에 접속한 사람이 있었다면 `backend\.env` 의 `JWT_SECRET` 을 바꾸세요 (예전 토큰이 새 계정과 겹치지 않게).
- `-Db Setup` · `-Db Reset` 은 서버를 켜기 전에 실행됩니다. 8000 포트를 쓰는 프로그램이 있으면 먼저 정리합니다.
- 서로 맞지 않는 조합 (`-Funnel -Mode Local`, `-Build -Dist Existing`) 은 아무것도 바꾸기 전에 중단합니다.

## 끄기

```
powershell -ExecutionPolicy Bypass -File deploy\start-demo.ps1 -Stop
```

