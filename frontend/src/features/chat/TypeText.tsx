import { useEffect, useState } from 'react'

function reduced(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

// 글을 한 글자씩 타자 치듯 보여 준다 (정제문이 막 도착했을 때). 다 쓰면 그대로 남는다. 움직임 줄이기면 바로 전부.
export default function TypeText({ text, msPerChar = 28 }: { text: string; msPerChar?: number }) {
  const [n, setN] = useState(() => (reduced() ? text.length : 0))

  useEffect(() => {
    if (n >= text.length) return
    const step = Math.max(1, Math.round(text.length / 120)) // 긴 글은 몇 글자씩
    const t = window.setTimeout(() => setN((v) => Math.min(text.length, v + step)), msPerChar)
    return () => window.clearTimeout(t)
  }, [n, text, msPerChar])

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, n)}
        {n < text.length && <span className="type-caret" />}
      </span>
    </>
  )
}
