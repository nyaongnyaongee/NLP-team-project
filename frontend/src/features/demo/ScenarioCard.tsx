import { useEffect, useState } from 'react'
import { heatLabel, loadMissions, saveMissions, type Scenario } from './scenarios'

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
  const [done, setDone] = useState<boolean[]>(() => loadMissions(scenario))
  const finished = shown >= total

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
            <ol className="scene-thread">
              {scene.messages.slice(0, shown).map((m, i) => {
                const firstOfRun = i === 0 || scene.messages[i - 1].from !== m.from
                return (
                  <li key={i} className="scene-msg">
                    {firstOfRun && <span className="scene-from">{m.from}</span>}
                    {m.photo ? (
                      <span className="scene-bubble scene-photo" role="img" aria-label={m.text}>
                        <span aria-hidden="true">🩹</span>
                        <small>{m.text}</small>
                      </span>
                    ) : (
                      <span className="scene-bubble">{m.text}</span>
                    )}
                  </li>
                )
              })}
              {!finished && (
                <li className="scene-msg">
                  <span className="scene-bubble scene-typing" aria-label="입력 중">
                    <i />
                    <i />
                    <i />
                  </span>
                </li>
              )}
            </ol>
          </div>

          {finished && (
            <div className="scene-after">
              <p className="scene-thought">💭 {scene.thought}</p>
              <p className="scene-now">지금, 담임 선생님께 메시지를 보낸다.</p>
              <ul className="scenario-missions">
                {scenario.missions.map((m, i) => (
                  <li key={m}>
                    <label>
                      <input
                        type="checkbox"
                        checked={done[i]}
                        onChange={() => {
                          const next = done.map((v, j) => (j === i ? !v : v))
                          setDone(next)
                          saveMissions(scenario, next)
                        }}
                      />
                      <span>{m}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {scenario.note && <p className="scenario-note">{scenario.note}</p>}
              <p className="scenario-rule">
                참지 말고 보내세요. <b>욕설 · 반말 대환영.</b> 선생님 화면에 어떻게 도착하는지는… 보내 보면 압니다 🔓
              </p>
              <button type="button" className="link-button scene-replay" onClick={() => setShown(0)}>
                ↺ 장면 다시 보기
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
