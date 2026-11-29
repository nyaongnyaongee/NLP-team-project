import { useCallback, useRef, useState, type ReactNode } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { listStartable, startConversation } from '../../api/conversations'
import { sendMessage } from '../../api/messages'
import type { Startable } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { SCHOOL_NAME } from '../../components/AppShell'
import AddChild from '../chat/AddChild'
import { useResource } from '../chat/useResource'
import ScenarioCard from '../demo/ScenarioCard'
import { PICK, findScenario, loadScenarioId, saveScenarioId } from '../demo/scenarios'
import { CalendarIcon, ChatIcon, ClockIcon, FlagIcon } from '../../components/icons'

const NONE: Startable[] = []
const MAX = 2000

// 「자주 쓰는 글」: 누르면 입력칸에 틀이 채워지고 첫 빈칸(○ 또는 (…))이 선택된다. {child} = 고른 자녀 이름
const TEMPLATES: { label: string; hint: string; icon: ReactNode; text: string }[] = [
  {
    label: '결석',
    hint: '날짜와 사유를 알려요',
    icon: <CalendarIcon />,
    text: '선생님 안녕하세요. {child}가 ○월 ○일에 (사유) 때문에 결석하려고 합니다.',
  },
  {
    label: '조퇴 · 지각',
    hint: '시간과 데리러 갈 때를 알려요',
    icon: <ClockIcon />,
    text: '선생님 안녕하세요. {child}가 ○월 ○일 ○시에 (사유)로 조퇴하려고 합니다. ○시쯤 데리러 가겠습니다.',
  },
  {
    label: '체험학습 신청',
    hint: '기간과 신청서 내는 날을 물어요',
    icon: <FlagIcon />,
    text: '선생님 안녕하세요. ○월 ○일부터 ○일까지 (사유)로 {child} 교외체험학습을 신청하려고 합니다. 신청서는 언제까지 내면 될까요?',
  },
  {
    label: '상담 요청',
    hint: '상담할 내용과 시간을 여쭤요',
    icon: <ChatIcon />,
    text: '선생님 안녕하세요. {child} (상담할 내용) 때문에 상담을 받고 싶습니다. 편하신 시간을 알려 주시면 맞추겠습니다.',
  },
]
const BLANK = /○|\([^)]*\)/

// 학부모 첫 화면 「메시지 작성」: 담임 카드(자녀가 여럿이면 골라서) + 글쓰기. 보내면 새 대화방이 열리고 그 방으로 간다 (문의마다 대화방)
export default function ParentCompose() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const load = useCallback(() => listStartable(), [])
  const { data: kids, setData, loaded, error } = useResource(load, NONE)
  const [pickedId, setPickedId] = useState<number | null>(null)
  const [text, setText] = useState('')
  const [showTemplates, setShowTemplates] = useState(() => !loadScenarioId()) // 역할 카드가 있으면 틀은 접어 둔다
  const textRef = useRef<HTMLTextAreaElement>(null)
  const [busy, setBusy] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  // 시연 역할 카드 (시연 QR 로 들어왔을 때): null = 시연 아님, PICK = 아직 안 고름 → 상황 고르기 화면으로, 그 밖 = 고른 카드
  const [demoId] = useState(() => loadScenarioId())
  const scenario = findScenario(demoId)

  const picked = kids.find((k) => k.student_id === pickedId) ?? kids[0] ?? null
  const given = picked ? picked.student_name.replace(/^[가-힣](?=[가-힣]{2}$)/, '') : '아이' // 박지민 → 지민
  // 부르는 이름: 받침이 있으면 「이」를 붙인다 (지민 → 지민이가, 지우 → 지우가)
  const last = given.charCodeAt(given.length - 1)
  const childName = last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 !== 0 ? `${given}이` : given

  function applyTemplate(template: string) {
    const filled = template.replaceAll('{child}', childName)
    setText(filled)
    const m = BLANK.exec(filled)
    requestAnimationFrame(() => {
      const el = textRef.current
      if (!el) return
      el.focus()
      if (m) el.setSelectionRange(m.index, m.index + m[0].length)
    })
  }

  async function onSend() {
    const body = text.trim()
    if (!picked || body === '' || busy) return
    setBusy(true)
    setSendError(null)
    try {
      const conv = await startConversation(picked.student_id)
      await sendMessage(conv.id, body)
      setText('')
      navigate(`/parent/chats?chat=${conv.id}`)
    } catch (e) {
      setSendError(e instanceof Error ? e.message : '보내지 못했습니다')
      setBusy(false)
    }
  }

  // 받는 선생님 카드: 시연 상황 카드가 있으면 작은 칩으로 상황 카드 위에, 없으면 원래 큰 카드로 아래에
  const teacherCards = (
    <div className={`teacher-cards${scenario ? ' compact' : ''}`} role={kids.length > 1 ? 'radiogroup' : undefined} aria-label="받는 선생님">
      {kids.map((k) => {
        const on = picked?.student_id === k.student_id
        return (
          <button
            key={k.student_id}
            type="button"
            className={`teacher-card${on ? ' on' : ''}`}
            role={kids.length > 1 ? 'radio' : undefined}
            aria-checked={kids.length > 1 ? on : undefined}
            onClick={() => setPickedId(k.student_id)}
          >
            <span className={`avatar${scenario ? '' : ' big'}`}>{k.teacher_name.slice(0, 1)}</span>
            <span>
              <b>{k.teacher_name} 선생님{scenario ? '께' : ''}</b>
              <small>
                {SCHOOL_NAME} · {k.student_name} 담임
              </small>
            </span>
          </button>
        )
      })}
    </div>
  )

  if (demoId === PICK) return <Navigate to="/parent/pick" replace />

  return (
    <section className="compose-home">
      {/* PC 에서 두 칸(왼쪽 인사 · 받는 선생님 | 오른쪽 메시지 작성)으로 나누는 묶음. 휴대폰에선 display: contents 라 상자가 없다 (design/desktop.css) */}
      <div className="compose-side">
      {/* 시연 상황 카드가 있으면 큰 제목 · 큰 선생님 카드를 줄여, 카드를 보면서 바로 아래 입력칸에 쓰게 한다 */}
      {!scenario && (
        <>
          <h2 className="hero-title">
            선생님께{' '}
            <br />
            이야기를 전해보세요.
          </h2>
          <p className="sub">{session?.name} 학부모님의 소통 공간입니다.</p>
        </>
      )}

      {scenario && teacherCards}
      {scenario && (
        <ScenarioCard
          key={scenario.id}
          scenario={scenario}
          closeLabel="다른 상황 고르기"
          onClose={() => {
            saveScenarioId(PICK)
            navigate('/parent/pick')
          }}
        />
      )}

      {!loaded && !error && <p className="loading">불러오는 중</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      {loaded && kids.length === 0 && (
        <div className="empty">
          아직 연결된 자녀가 없어요.
          <br />
          담임 선생님께 받은 초대 코드로 자녀를 추가해 주세요.
        </div>
      )}
      {!scenario && teacherCards}
      {loaded && !scenario && (
        <AddChild
          onAdded={(s) => {
            setData((rows) => [...rows, s])
            setPickedId(s.student_id)
          }}
        />
      )}

      </div>

      <div className="compose-main">
      {picked && (
        <>
          {!scenario && (
            <>
              <div className="compose-head">
                <h3>메시지 작성</h3>
                <button type="button" className="link-button" onClick={() => setShowTemplates((v) => !v)}>
                  {showTemplates ? '자주 쓰는 글 숨기기' : '자주 쓰는 글'}
                </button>
              </div>
              {showTemplates && (
                <div className="example-chips">
                  {TEMPLATES.map((t) => (
                    // 휴대폰은 이름만 (아이콘 · 설명은 CSS 로 숨김), PC 는 아이콘 · 이름 · 설명 · › 한 줄
                    <button key={t.label} type="button" className="template-item" onClick={() => applyTemplate(t.text)}>
                      <span className="template-ico" aria-hidden="true">{t.icon}</span>
                      <span className="template-text">
                        <b>{t.label}</b>
                        <small>{t.hint}</small>
                      </span>
                      <span className="template-arrow" aria-hidden="true">›</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {/* 입력칸 · 글자 수 · 전송을 카드 하나로 */}
          <div className="compose-box">
            <textarea
              ref={textRef}
              className="compose-text"
              value={text}
              maxLength={MAX}
              onChange={(e) => setText(e.target.value)}
              placeholder="선생님께 전달할 내용을 적어주세요."
              aria-label={`${picked.teacher_name} 선생님께 보낼 메시지`}
            />
            <div className="compose-foot">
              <span className="char-count">
                {text.length} / {MAX}
              </span>
              <button type="button" className="primary send-big" onClick={() => void onSend()} disabled={busy || text.trim() === ''}>
                {busy ? (<><span className="spinner" />보내는 중</>) : '보내기'}
              </button>
            </div>
          </div>
          {sendError && <p className="alert" role="alert">{sendError}</p>}
        </>
      )}
      </div>
    </section>
  )
}
