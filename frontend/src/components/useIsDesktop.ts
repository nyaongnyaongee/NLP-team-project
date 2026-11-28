import { useSyncExternalStore } from 'react'

// PC 레이아웃 조건. design/desktop.css 의 @media 와 같은 문자열이어야 한다.
export const DESKTOP_QUERY = 'screen and (min-width: 1024px) and (min-height: 500px)'

const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(DESKTOP_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
const isDesktopNow = () => window.matchMedia(DESKTOP_QUERY).matches

// 지금 PC 레이아웃인지. 창 크기 조절 · 기기 회전에 바로 따라 바뀐다.
// 보여 줄 구성을 고를 때만 쓴다. 대화방의 key · 감싸는 요소 · 렌더 위치에는 쓰지 않는다 (다시 만들어져 쓰던 글이 사라진다).
export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, isDesktopNow)
}
