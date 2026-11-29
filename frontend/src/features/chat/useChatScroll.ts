import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Message } from '../../api/types'
import { getScroller, onScrollerScroll } from '../../components/scroller'
import { isDesktopNow, useIsDesktop } from '../../components/useIsDesktop'

const NEAR_BOTTOM = 80 // 맨 아래에서 이 안(px)이면 「아래를 보는 중」으로 본다

const distanceFromBottom = (el: HTMLElement) => el.scrollHeight - el.scrollTop - el.clientHeight
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

// 채팅 하단 자동 스크롤 (교사 · 학부모 대화방 공용). 스크롤하는 곳은 컴포넌트 밖의 .content 이므로 logRef 로 찾아간다.
//  - 대화를 열면 맨 아래로 (바로)
//  - 새 메시지(마지막 번호가 커진 때만 — 정제가 끝나 높이만 바뀐 것은 제외):
//      내가 보낸 글 → 항상 맨 아래로 / 상대 글 → 아래를 보는 중이면 맨 아래로, 위를 보는 중이면 이동하지 않고 showNew 를 켠다
//  - 맨 아래에 닿거나 scrollToBottom 을 부르면 showNew 가 꺼진다
//  - 휴대폰 ↔ PC 화면이 바뀌면 스크롤하는 곳이 달라지므로, 보던 위치(맨 아래 또는 보던 첫 글)를 새 곳에서 다시 맞춘다
export function useChatScroll(messages: Message[], isMine: (m: Message) => boolean) {
  const logRef = useRef<HTMLUListElement>(null)
  const [showNew, setShowNew] = useState(false)
  const lastIdRef = useRef<number | null>(null)
  const isMineRef = useRef(isMine)
  useEffect(() => {
    isMineRef.current = isMine
  })

  const scroller = () => getScroller(logRef.current)
  // 마지막으로 보던 위치. 화면이 바뀌는 순간에는 scroll 이벤트가 없어 직전 값이 남는다
  const seen = useRef<{ atBottom: boolean; first: Element | null; offset: number }>({ atBottom: true, first: null, offset: 0 })

  const scrollToBottom = useCallback((smooth = true) => {
    const el = getScroller(logRef.current)
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: smooth && !reduceMotion() ? 'smooth' : 'auto' })
    setShowNew(false)
  }, [])

  const isDesktop = useIsDesktop()
  const wasDesktopRef = useRef(isDesktop)

  // 지금 보는 위치를 적어 둔다. CSS 는 바뀌었는데 아직 위치를 못 맞춘 사이에는 적지 않는다 (새 스크롤 칸의 처음 위치가 덮어쓴다)
  const remember = useCallback((el: HTMLElement) => {
    if (isDesktopNow() !== wasDesktopRef.current) return
    const atBottom = distanceFromBottom(el) <= NEAR_BOTTOM
    const top = el.getBoundingClientRect().top
    const first = Array.from(logRef.current?.children ?? []).find((row) => row.getBoundingClientRect().bottom > top) ?? null
    seen.current = { atBottom, first, offset: first ? first.getBoundingClientRect().top - top : 0 }
  }, [])

  // 스크롤할 때: 보던 위치를 적어 두고, 사용자가 직접 맨 아래까지 내려오면 버튼을 지운다
  useEffect(
    () =>
      onScrollerScroll(
        () => logRef.current,
        (el) => {
          remember(el)
          if (distanceFromBottom(el) <= NEAR_BOTTOM) setShowNew(false)
        },
      ),
    [remember],
  )

  useLayoutEffect(() => {
    if (wasDesktopRef.current === isDesktop) return
    wasDesktopRef.current = isDesktop
    const el = getScroller(logRef.current)
    if (!el) return
    const { atBottom, first, offset } = seen.current
    if (atBottom) el.scrollTop = el.scrollHeight
    else if (first?.isConnected) el.scrollTop += first.getBoundingClientRect().top - el.getBoundingClientRect().top - offset
  }, [isDesktop])

  useLayoutEffect(() => {
    if (messages.length === 0) return
    const lastId = Math.max(...messages.map((m) => m.id))
    const prev = lastIdRef.current
    lastIdRef.current = lastId
    if (prev === null) {
      scrollToBottom(false) // 처음 열림
      return
    }
    if (lastId <= prev) {
      // 새 글은 없어도 높이가 바뀔 수 있다 (정제가 끝남). 스크롤이 없었으니 여기서 위치를 다시 적는다
      const now = scroller()
      if (now) remember(now)
      return
    }
    const fresh = messages.filter((m) => m.id > prev)
    const el = scroller()
    // 여기서는 새 글이 이미 그려졌다. 새 글이 차지한 높이를 빼야 「글이 오기 전에 아래를 보고 있었나」를 알 수 있다
    // (빼지 않으면 80px 보다 높은 글은 맨 아래에 있어도 따라가지 않는다)
    const rows = logRef.current?.children
    const lastOld = rows?.[rows.length - fresh.length - 1]
    const added = rows && lastOld ? rows[rows.length - 1].getBoundingClientRect().bottom - lastOld.getBoundingClientRect().bottom : 0
    if (fresh.some((m) => isMineRef.current(m)) || (el && distanceFromBottom(el) - added <= NEAR_BOTTOM)) scrollToBottom()
    else {
      if (el) remember(el)
      setShowNew(true)
    }
  }, [messages, scrollToBottom, remember])

  return { logRef, showNew, scrollToBottom }
}
