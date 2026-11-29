import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { getScroller, onScrollerScroll } from './scroller'
import { isDesktopNow, useIsDesktop } from './useIsDesktop'
import EmptyState from './EmptyState'
import { ChatIcon } from './icons'

// root 안에서 top 아래에서 시작하는 첫 요소. 감싸는 상자보다 그 안의 가장 안쪽 것을 고른다
// (상자를 기준으로 잡으면, 화면 모드에 따라 상자 안에 생기는 것만큼 읽던 글이 밀린다).
// 「‹」 단추(.back)는 PC 분할 화면에서 숨겨지므로 기준으로 삼지 않는다.
function firstStartingFrom(root: Element, top: number): Element | null {
  for (const child of Array.from(root.children)) {
    if (child.matches('.back')) continue
    const box = child.getBoundingClientRect()
    const startsBelow = box.height > 0 && box.top >= top
    if (startsBelow || box.height === 0 || box.bottom > top) {
      const inner = firstStartingFrom(child, top)
      if (inner) return inner
      if (startsBelow) return child
    }
  }
  return null
}

// 목록 + 상세 화면. PC 는 둘을 나란히, 휴대폰은 하나만 보여 준다 (상세가 있으면 상세, 없으면 목록).
// 휴대폰에서는 감싸는 칸이 display: contents 라 상자가 생기지 않는다 (design/desktop.css).
// 중요: 상세 칸은 화면 크기와 상관없이 늘 둘째 자리의 같은 요소다. 그래서 창 크기를 바꿔도 대화방이 다시 만들어지지 않아
// 쓰던 글 · AI 초안 · 열어 둔 패널이 남는다. 이 화면을 쓰는 곳은 선택 여부로 일찍 return 하지 말고 늘 SplitView 를 돌려줄 것.
export default function SplitView({
  list,
  detail,
  placeholder,
  detailKey,
}: {
  list: ReactNode
  detail: ReactNode | null // 고른 것이 없으면 null
  placeholder: string // PC 에서 고른 것이 없을 때 상세 칸에 보일 안내
  detailKey: number | null // 고른 것의 번호. 바뀌면 상세 칸을 맨 위부터 보여 준다
}) {
  const isDesktop = useIsDesktop()
  const detailRef = useRef<HTMLDivElement>(null)

  // 휴대폰 ↔ PC 가 바뀌면 스크롤하는 곳이 달라지므로, 상세에서 보던 첫 요소를 적어 뒀다가 새 곳에서 다시 맞춘다 (null = 맨 위).
  // 대화방(.chat-screen)은 useChatScroll 이 따로 맞춘다
  const seen = useRef<{ first: Element; offset: number } | null>(null)
  const wasDesktopRef = useRef(isDesktop)
  const ownedByChat = () => !!detailRef.current?.querySelector('.chat-screen')

  // PC 상세 칸은 다시 쓰이므로 앞에서 보던 스크롤 위치가 남는다 (대화방은 글을 받은 뒤 맨 아래로 간다)
  useLayoutEffect(() => {
    seen.current = null
    if (detailRef.current) detailRef.current.scrollTop = 0
  }, [detailKey])

  const remember = useCallback((scroller: HTMLElement) => {
    const root = detailRef.current
    // CSS 는 바뀌었는데 아직 위치를 못 맞춘 사이에는 적지 않는다
    if (!root || isDesktopNow() !== wasDesktopRef.current || ownedByChat()) return
    const top = scroller.getBoundingClientRect().top
    const first = scroller.scrollTop > 0 ? firstStartingFrom(root, top) : null
    seen.current = first ? { first, offset: first.getBoundingClientRect().top - top } : null
  }, [])

  useEffect(() => onScrollerScroll(() => detailRef.current?.firstElementChild ?? null, remember), [remember])

  useLayoutEffect(() => {
    if (wasDesktopRef.current === isDesktop) return
    wasDesktopRef.current = isDesktop
    const scroller = getScroller(detailRef.current?.firstElementChild)
    if (!scroller || ownedByChat()) return
    const kept = seen.current
    if (!kept) scroller.scrollTop = 0
    else if (kept.first.isConnected) scroller.scrollTop += kept.first.getBoundingClientRect().top - scroller.getBoundingClientRect().top - kept.offset
  }, [isDesktop])

  return (
    <div className="split">
      {isDesktop || !detail ? <div className="split-pane split-list">{list}</div> : null}
      <div className="split-pane split-detail" ref={detailRef}>
        {detail ?? (isDesktop ? (
          <div className="split-placeholder">
            <EmptyState size="inline" icon={<ChatIcon />} title={placeholder}>
              목록에서 하나를 고르면 이 자리에 내용이 열려요.
            </EmptyState>
          </div>
        ) : null)}
      </div>
    </div>
  )
}
