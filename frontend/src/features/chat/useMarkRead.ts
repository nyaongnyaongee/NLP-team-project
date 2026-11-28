import { useEffect } from 'react'
import { markRead } from '../../api/conversations'
import type { Message } from '../../api/types'
import { DESKTOP_QUERY } from '../../components/useIsDesktop'
import { useRealtimeHub } from '../../realtime/RealtimeContext'

// 대화방을 보고 있는 동안 새 메시지가 보이면 읽음으로 알린다 (목록의 빨간 숫자가 0 이 된다).
// 탭이 숨겨져 있을 때는 읽은 것이 아니므로 기다렸다가, 다시 보이면 알린다. 실패해도 화면은 그대로 둔다.
// PC 분할 화면은 목록 · 메뉴가 계속 보이는데 서버는 읽음 처리를 알려 주지 않으므로, 성공하면 앱 안에서 「대화 바뀜」을 알려 다시 읽게 한다.
export function useMarkRead(conversationId: number, messages: Message[]) {
  const lastId = messages.length ? messages[messages.length - 1].id : null
  const hub = useRealtimeHub()
  useEffect(() => {
    if (lastId === null) return
    const send = () => {
      if (document.hidden) return
      void markRead(conversationId)
        .then(() => {
          if (window.matchMedia(DESKTOP_QUERY).matches) hub.emitLocal({ type: 'changed', conversationId })
        })
        .catch(() => {})
    }
    send()
    document.addEventListener('visibilitychange', send)
    return () => document.removeEventListener('visibilitychange', send)
  }, [conversationId, lastId, hub])
}
