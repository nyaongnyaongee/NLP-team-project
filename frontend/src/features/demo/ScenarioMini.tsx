import { useEffect, useState } from 'react'
import { act2Seen, findScenario, loadScenarioId, markAct2Seen } from './scenarios'
import SceneThread from './SceneThread'

const STEP_MS = 1100

// 시연 중 학부모 채팅방 입력칸 위의 작은 역할 카드: 보낸 뒤에도 상황이 이어지게.
// 1막 = 「이렇게 따져 보세요」. 선생님 답장이 도착하면(replied) 2막: 장면 휴대폰에 새 메시지가 하나씩 와서
// 화를 다시 붙이고, 새로 할 말이 뜬다. 2막은 한 번만 펼쳐 보이고 다음부터는 다 보인 채로.
export default function ScenarioMini({ convId, replied }: { convId: number; replied: boolean }) {
  const [scenario] = useState(() => findScenario(loadScenarioId()))
  const [seenBefore] = useState(() => (scenario ? act2Seen(convId) : false))
  const [open, setOpen] = useState(false)
  const [act2, setAct2] = useState(seenBefore)
  const total = scenario?.act2.messages.length ?? 0
  const [shown, setShown] = useState(seenBefore ? total : 0)

  // 선생님 답이 처음 도착한 순간 2막 시작 (렌더 중 상태 맞추기)
  if (scenario && replied && !act2) {
    setAct2(true)
    setOpen(true)
    setShown(0)
  }
  const playing = act2 && shown < total

  useEffect(() => {
    if (!playing) return
    const t = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? 900 : STEP_MS)
    return () => window.clearTimeout(t)
  }, [playing, shown])

  useEffect(() => {
    if (scenario && act2) markAct2Seen(convId)
  }, [scenario, act2, convId])

  if (!scenario) return null
  const missions = act2 ? scenario.act2.missions : scenario.missions
  const fresh = act2 && !seenBefore

  return (
    <div className={`scenario-mini${open ? ' open' : ''}${fresh ? ' fresh' : ''}`}>
      <button type="button" className="scenario-mini-bar" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span aria-hidden="true">{scenario.emoji}</span>
        <b>{scenario.title}</b>
        <span className={`scenario-mini-act${act2 ? ' two' : ''}`}>{act2 ? '2막 🔔' : '1막'}</span>
        <i aria-hidden="true">{open ? '▴' : '▾'}</i>
      </button>
      {open && (
        <div className="scenario-mini-body" aria-live="polite">
          {act2 ? (
            <>
              <div className="scene-phone">
                <div className="scene-phone-bar">
                  <span>‹</span>
                  <b>{scenario.scene.room}</b>
                  <span aria-hidden="true">☰</span>
                </div>
                <SceneThread messages={scenario.act2.messages} shown={shown} typing={playing} />
              </div>
              {!playing && <p className="scene-thought">💭 {scenario.act2.thought}</p>}
            </>
          ) : (
            <p className="scene-thought">💭 {scenario.scene.thought}</p>
          )}
          {!playing && (
            <ul className="scenario-missions">
              <li className="scenario-missions-head">💬 {act2 ? '이번엔 이렇게 따져 보세요' : '이렇게 따져 보세요'}</li>
              {missions.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
          {!act2 && <p className="scenario-rule">선생님 답이 오면 2막이 시작돼요.</p>}
        </div>
      )}
    </div>
  )
}
