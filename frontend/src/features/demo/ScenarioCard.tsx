import { useEffect, useState } from 'react'
import { getDemoSettings } from '../../api/demo'
import { heatLabel, type Scenario } from './scenarios'
import SceneThread from './SceneThread'

const STEP_MS = 1100 // 메시지 하나가 도착하는 간격 (「입력 중…」 → 말풍선)

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

// 학부모 「메시지 작성」 위에 뜨는 역할 카드.
// 장면(언제 · 어디서) → 그 순간 휴대폰에 메시지가 하나씩 도착 → 속마음 → 해야 할 일(미션) 순서로 펼쳐진다.
// compact 면 입장 화면용 짧은 모양 (제목 · 장면 한 줄까지만).
export default function ScenarioCard({ scenario, compact = false, onClose, closeLabel = '카드 닫기' }: {
  scenario: Scenario
  compact?: boolean
  onClose?: () => void
  closeLabel?: string
}) {
  const { scene } = scenario
  const total = scene.messages.length
  const [shown, setShown] = useState(() => (compact || prefersReducedMotion() ? total : 0))
  const finished = shown >= total
  const [act2On, setAct2On] = useState(true) // 교사가 2막을 꺼 두었으면 「답이 오면 2막」 안내를 뺀다

  useEffect(() => {
    if (compact) return
    let alive = true
    getDemoSettings()
      .then((s) => alive && setAct2On(s.act2))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [compact])

  useEffect(() => {
    if (finished) return
    const t = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? 700 : STEP_MS)
    return () => window.clearTimeout(t)
  }, [shown, finished])

  const { fire, level } = heatLabel(scenario)

  return (
    <section className={`scenario-card${compact ? ' compact' : ''}`} aria-label={`역할 카드: ${scenario.title}`}>
      <div className="scenario-head">
        <span className="scenario-emoji" aria-hidden="true">{scenario.emoji}</span>
        <div>
          <h3>{scenario.title}</h3>
          <small>
            실제 사례 · {level} <span className="scenario-fire">{fire}</span>
          </small>
        </div>
        {onClose && (
          <button type="button" className="link-button scenario-close" onClick={onClose}>
            {closeLabel}
          </button>
        )}
      </div>

      <p className="scene-when">
        🕓 {scene.time} · {scene.place}
      </p>

      {!compact && (
        <>
          <div className="scene-phone" aria-live="polite">
            <div className="scene-phone-bar">
              <span>‹</span>
              <b>{scene.room}</b>
              <span aria-hidden="true">☰</span>
            </div>
            <SceneThread messages={scene.messages} shown={shown} typing={!finished} />
          </div>

          {finished && (
            <div className="scene-after">
              <div className="scene-angry">
                <p>💭 {scene.thought}</p>
                <ul>
                  {scenario.missions.map((m) => (
                    <li key={m}>👉 {m}</li>
                  ))}
                </ul>
              </div>
              {scenario.note && <p className="scenario-note">{scenario.note}</p>}
              <p className="scenario-rule">
                <b>욕설 · 반말 대환영</b>
                {act2On && ' · 답이 오면 2막 🔔'}
                <button type="button" className="link-button scene-replay" onClick={() => setShown(0)}>
                  ↺ 다시 보기
                </button>
              </p>
            </div>
          )}
        </>
      )}
    </section>
  )
}
