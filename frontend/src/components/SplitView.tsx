import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useIsDesktop } from './useIsDesktop'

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

  // PC 상세 칸은 다시 쓰이므로 앞에서 보던 스크롤 위치가 남는다 (대화방은 글을 받은 뒤 맨 아래로 간다)
  useLayoutEffect(() => {
    if (detailRef.current) detailRef.current.scrollTop = 0
  }, [detailKey])

  return (
    <div className="split">
      {isDesktop || !detail ? <div className="split-pane split-list">{list}</div> : null}
      <div className="split-pane split-detail" ref={detailRef}>
        {detail ?? (isDesktop ? <p className="empty split-placeholder">{placeholder}</p> : null)}
      </div>
    </div>
  )
}
