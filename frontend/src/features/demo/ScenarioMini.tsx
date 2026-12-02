import { useState } from 'react'
import { findScenario, loadMissions, loadScenarioId, saveMissions } from './scenarios'

// 시연 중 학부모 채팅방 위의 작은 역할 카드: 보낸 뒤에도 상황 · 미션이 이어지게.
// 접힌 모양 = 한 줄(🎂 제목 · 미션 1/2), 펼치면 속마음 + 미션 체크(작성 화면 카드와 같은 체크를 씀).
export default function ScenarioMini() {
  const [scenario] = useState(() => findScenario(loadScenarioId()))
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState<boolean[]>(() => (scenario ? loadMissions(scenario) : []))
  if (!scenario) return null

  const count = done.filter(Boolean).length
  const all = count === scenario.missions.length

  function toggle(i: number) {
    if (!scenario) return
    const next = done.map((v, j) => (j === i ? !v : v))
    setDone(next)
    saveMissions(scenario, next)
  }

  return (
    <div className={`scenario-mini${open ? ' open' : ''}`}>
      <button type="button" className="scenario-mini-bar" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span aria-hidden="true">{scenario.emoji}</span>
        <b>{scenario.title}</b>
        <span className={`scenario-mini-count${all ? ' all' : ''}`}>
          {all ? '미션 완료 🎉' : `미션 ${count}/${scenario.missions.length}`}
        </span>
        <i aria-hidden="true">{open ? '▴' : '▾'}</i>
      </button>
      {open && (
        <div className="scenario-mini-body">
          <p className="scene-thought">💭 {scenario.scene.thought}</p>
          <ul className="scenario-missions">
            {scenario.missions.map((m, i) => (
              <li key={m}>
                <label>
                  <input type="checkbox" checked={done[i]} onChange={() => toggle(i)} />
                  <span>{m}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="scenario-rule">
            남은 미션도 이어서 보내 보세요. <b>욕설 · 반말 대환영.</b>
          </p>
        </div>
      )}
    </div>
  )
}
