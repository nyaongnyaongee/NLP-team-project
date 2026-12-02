import { useEffect, useState } from 'react'
import { getDemoSettings } from '../../api/demo'
import { act2Seen, findScenario, loadScenarioId, markAct2Seen } from './scenarios'
import SceneThread from './SceneThread'

const STEP_MS = 1100

// 시연 중 학부모 채팅방 입력칸 위의 작은 역할 카드: 보낸 뒤에도 상황이 이어지게.
// 1막 = 「이렇게 따져 보세요」. 선생님 답장이 도착하면(replied) 2막: 장면 휴대폰에 새 메시지가 하나씩 와서
// 화를 다시 붙이고, 새로 할 말이 뜬다. 2막은 한 번만 펼쳐 보이고 다음부터는 다 보인 채로.
// replies = 내가 처음 보낸 뒤 온 선생님 답 수. 답이 올 때마다 교사의 「2막」 스위치를 다시 확인한다 (꺼져 있으면 1막만)
export default function ScenarioMini({ convId, replies }: { convId: number; replies: number }) {
  const [scenario] = useState(() => findScenario(loadScenarioId()))
  const [seenBefore] = useState(() => (scenario ? act2Seen(convId) : false))
  const [open, setOpen] = useState(false)
  const [act2, setAct2] = useState(seenBefore)
  const total = scenario?.act2.messages.length ?? 0
  const [shown, setShown] = useState(seenBefore ? total : 0)
  const [allowed, setAllowed] = useState(false) // 교사가 2막을 켜 두었는가 (답이 온 뒤에 물어본다)

  useEffect(() => {
    if (!scenario || act2 || replies === 0) return
    let alive = true
    getDemoSettings()
      .then((s) => alive && setAllowed(s.act2))
      .catch(() => alive && setAllowed(true)) // 못 물어보면 원래대로 2막
    return () => {
      alive = false
    }
  }, [scenario, act2, replies])

  // 선생님 답이 처음 도착하면 2막 「도착」만 알린다 (렌더 중 상태 맞추기).
  // 저절로 펼치지 않는다 — 학부모가 선생님 답을 먼저 읽고, 카드를 눌러 열면 그때 메시지가 하나씩 온다
  if (scenario && replies > 0 && allowed && !act2) {
    setAct2(true)
    setOpen(false) // 1막 카드를 펼쳐 둔 채였어도 접어서 선생님 답이 보이게
    setShown(0)
  }
  const playing = act2 && open && shown < total
  const waiting = act2 && !open && shown < total // 도착했지만 아직 안 열어 봄

  useEffect(() => {
    if (!playing) return
    const t = window.setTimeout(() => setShown((n) => n + 1), shown === 0 ? 900 : STEP_MS)
    return () => window.clearTimeout(t)
  }, [playing, shown])

  // 입력칸을 누르면 접는다 (펼친 카드가 대화 · 키보드 위를 가리지 않게). 접힌 줄에도 할 말이 보인다
  useEffect(() => {
    if (!open) return
    function onFocus(e: FocusEvent) {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) setOpen(false)
    }
    document.addEventListener('focusin', onFocus)
    return () => document.removeEventListener('focusin', onFocus)
  }, [open])

  useEffect(() => {
    if (scenario && act2 && shown >= total) markAct2Seen(convId) // 끝까지 본 뒤에만 (안 열어 봤으면 다음에도 연출)
  }, [scenario, act2, shown, total, convId])

  if (!scenario) return null
  const missions = act2 ? scenario.act2.missions : scenario.missions

  return (
    <div className={`scenario-mini${open ? ' open' : ''}${waiting ? ' waiting' : ''}`}>
      <button type="button" className="scenario-mini-bar" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span aria-hidden="true">{scenario.emoji}</span>
        <b>{open || waiting ? scenario.title : `👉 ${missions.join(' · ')}`}</b>
        <span className={`scenario-mini-act${act2 ? ' two' : ''}`}>
          {waiting ? '2막 도착 🔔 눌러서 보기' : act2 ? '2막' : '1막'}
        </span>
        <i aria-hidden="true">{open ? '▴' : '▾'}</i>
      </button>
      {open && (
        <div className="scenario-mini-body" aria-live="polite">
          {act2 && (
            <div className="scene-phone">
              <SceneThread messages={scenario.act2.messages} shown={shown} typing={playing} />
            </div>
          )}
          {(!act2 || shown >= total) && (
            <div className="scene-angry">
              <p>💭 {act2 ? scenario.act2.thought : scenario.scene.thought}</p>
              <ul>
                {missions.map((m) => (
                  <li key={m}>👉 {m}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
