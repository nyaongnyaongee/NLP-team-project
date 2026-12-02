import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getDemoSettings, setDemoSettings } from '../../api/demo'

// 교사 「학생」 탭 위: 학부모 입장 QR 로 가는 버튼 + 시연 「2막」 스위치. 폰 · 패드(PC) 화면 모두 이 카드가 보인다.
// 초대 코드는 화면에 보이지 않는다 — 시연 QR(/teacher/cards) 주소에 코드가 들어 있어 학부모는 이름만 적고 들어온다.
// 2막: 선생님 답이 오면 학부모 시나리오 카드에 이어지는 장면. 사람이 몰려 오래 걸리면 꺼서 1막만 돌게 한다.
export default function InviteCard() {
  const [act2, setAct2] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    getDemoSettings()
      .then((s) => alive && setAct2(s.act2))
      .catch(() => alive && setError('2막 설정을 불러오지 못했어요'))
    return () => {
      alive = false
    }
  }, [])

  async function toggle() {
    if (act2 === null || busy) return
    setBusy(true)
    setError(null)
    try {
      setAct2((await setDemoSettings({ act2: !act2 })).act2)
    } catch (e) {
      setError(e instanceof Error ? e.message : '바꾸지 못했어요')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="invite-card">
      <div className="invite-row">
        <div>
          <small>학부모 입장</small>
          <b>QR 을 찍고 이름만 적으면 바로 들어와요</b>
        </div>
        <Link to="/teacher/cards" className="notice-create">
          🎭 QR 보기
        </Link>
      </div>
      <div className="invite-row demo-act2-row">
        <div>
          <small>시나리오 2막</small>
          <b>{act2 === null ? '확인 중' : act2 ? '켬 · 답장하면 학부모에게 2막이 와요' : '끔 · 1막만 진행해요'}</b>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={act2 === true}
          aria-label="시나리오 2막"
          className={`demo-switch${act2 ? ' on' : ''}`}
          onClick={() => void toggle()}
          disabled={act2 === null || busy}
        >
          <span />
        </button>
      </div>
      {error && <p className="alert" role="alert">{error}</p>}
    </section>
  )
}
