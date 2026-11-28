// 요소를 감싼 것 중 「지금 실제로 스크롤하는 곳」. 휴대폰 화면은 AppShell 의 .content, PC 분할 화면은 .split-pane.
// 화면 크기에 따라 바뀌므로 값을 기억해 두지 말고 쓸 때마다 부른다.
export function getScroller(el: Element | null | undefined): HTMLElement | null {
  for (let node = el?.parentElement ?? null; node; node = node.parentElement) {
    if (!node.matches('.content, .split-pane')) continue
    const overflow = getComputedStyle(node).overflowY
    if (overflow === 'auto' || overflow === 'scroll') return node
  }
  return null
}

// 위 스크롤하는 곳의 스크롤을 지켜본다. 문서에서 받아 그때의 스크롤하는 곳인지 가리므로, 화면 크기가 바뀌어도 다시 연결할 필요가 없다.
export function onScrollerScroll(getElement: () => Element | null, listener: (scroller: HTMLElement) => void): () => void {
  const onScroll = (event: Event) => {
    const scroller = getScroller(getElement())
    if (scroller && event.target === scroller) listener(scroller)
  }
  // scroll 이벤트는 위로 퍼지지 않아 capture 로 받는다
  document.addEventListener('scroll', onScroll, { capture: true, passive: true })
  return () => document.removeEventListener('scroll', onScroll, { capture: true })
}
