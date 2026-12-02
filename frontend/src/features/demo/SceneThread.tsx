import type { Scene } from './scenarios'

// 장면 휴대폰 속 대화: 보낸 사람이 바뀔 때만 이름, 사진 메시지는 사진 자리 모양. typing 이면 끝에 「입력 중…」 점 세 개.
export default function SceneThread({ messages, shown, typing }: {
  messages: Scene['messages']
  shown: number
  typing: boolean
}) {
  return (
    <ol className="scene-thread">
      {messages.slice(0, shown).map((m, i) => {
        const firstOfRun = i === 0 || messages[i - 1].from !== m.from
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
      {typing && (
        <li className="scene-msg">
          <span className="scene-bubble scene-typing" aria-label="입력 중">
            <i />
            <i />
            <i />
          </span>
        </li>
      )}
    </ol>
  )
}
