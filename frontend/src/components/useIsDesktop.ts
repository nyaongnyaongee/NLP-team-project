import { useSyncExternalStore } from 'react'

// PC 레이아웃 조건. design/desktop.css 의 @media 와 같은 문자열이어야 한다.
export const DESKTOP_QUERY = 'screen and (min-width: 1024px) and (min-height: 500px)'

const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(DESKTOP_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
// 조건이 맞고, PC CSS 도 실제로 적용됐을 때만 PC 다. 빌드는 CSS 의 조건을 새 표기(width>=1024px)로 바꾸는데
// 이를 모르는 브라우저는 CSS 만 무시한다. 조건만 보면 휴대폰 모양에 목록과 대화방이 함께 그려진다.
export const isDesktopNow = () =>
  window.matchMedia(DESKTOP_QUERY).matches &&
  getComputedStyle(document.documentElement).getPropertyValue('--ieum-layout').trim() === 'desktop'

// 지금 PC 레이아웃인지. 창 크기 조절 · 기기 회전에 바로 따라 바뀐다.
// 보여 줄 구성을 고를 때만 쓴다. 대화방의 key · 감싸는 요소 · 렌더 위치에는 쓰지 않는다 (다시 만들어져 쓰던 글이 사라진다).
export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, isDesktopNow)
}
