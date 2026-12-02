# 시연 설정  [재관]
# 학부모 시나리오 카드의 「2막」(선생님 답이 오면 이어지는 장면)을 켜고 끈다. 시연 중 사람이 몰려 한 바퀴가 길어지면
# 교사가 꺼서 1막만 돌게 한다. 스위치는 서버 메모리에만 둔다 (다시 켜면 켜진 상태로 시작) — DB 에 안 남긴다.
# 「시연 기록 지우기」(POST /demo/cleanup): 시연 중 쌓인 것을 지우고 예시만 남긴다 (app/demo_cleanup.py).
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app import demo_cleanup
from app.core.auth import current_user
from app.db.database import get_db
from app.routers.ws import hub

router = APIRouter(tags=["demo"])

_state = {"act2": True}


class DemoSettings(BaseModel):
    act2: bool


@router.get("/demo/settings", response_model=DemoSettings)
def get_settings(user=Depends(current_user)):
    return _state


@router.post("/demo/settings", response_model=DemoSettings)
def set_settings(body: DemoSettings, user=Depends(current_user)):
    if user["role"] != "teacher":
        raise HTTPException(403, "교사만 할 수 있습니다")
    _state["act2"] = body.act2
    return _state


class CleanupOut(BaseModel):
    parents: int
    students: int
    conversations: int
    messages: int
    tasks: int
    complaints: int


@router.post("/demo/cleanup", response_model=CleanupOut)
def cleanup(db: Session = Depends(get_db), user=Depends(current_user)):
    """시연 중 쌓인 것(손님 학부모가 남긴 것 · 예시 아닌 민원 · 직접 넣은 할 일)을 지우고 예시만 남긴다. 교사만."""
    if user["role"] != "teacher":
        raise HTTPException(403, "교사만 할 수 있습니다")
    result = demo_cleanup.cleanup(db)
    hub.notify_users([user["id"]], {"type": "students"})
    return result
