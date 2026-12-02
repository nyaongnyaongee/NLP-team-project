import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Conversation } from '../../api/types'
import { alertNewMessage, showBanner } from '../../realtime/alerts'

// 교사: 학부모 새 글이 「읽을 수 있게」 되면 알린다 (띵 + 화면 위 배너 + 화면을 안 볼 땐 알림 창).
// 정제 중(pending)인 글은 아직 교사가 못 읽으므로 기다렸다가, 정제가 끝나 목록이 다시 오면 그때 한 번 울린다.
// 처음 불러온 목록(이미 있던 안 읽은 글)은 울리지 않는다.
export function useNewMessageAlert(conversations: Conversation[], loaded: boolean) {
  const navigate = useNavigate()
  const seen = useRef<Map<number, string> | null>(null)

  useEffect(() => {
    if (!loaded) return
    const next = new Map<number, string>()
    const fresh: Conversation[] = []
    for (const c of conversations) {
      const last = c.preview?.last
      if (!last || last.mine || last.status === 'pending' || !c.unread) continue
      const sig = `${c.last_message_at ?? ''}|${c.unread}`
      next.set(c.id, sig)
      if (seen.current && seen.current.get(c.id) !== sig) fresh.push(c)
    }
    seen.current = next
    if (fresh.length === 0) return
    const c = fresh[0]
    const who = c.parent_name ?? `${c.student_name} 학부모`
    const body = fresh.length > 1 ? `${who} 외 ${fresh.length - 1}곳` : (c.preview?.last?.text ?? '새 메시지가 왔어요')
    alertNewMessage(`새 메시지 · ${who}`, body, () => navigate(`/teacher?chat=${c.id}`))
    // 화면 위 배너: 그 대화방을 이미 보고 있으면 띄우지 않는다
    const viewing = new URLSearchParams(window.location.search).get('chat') === String(c.id)
    if (!viewing || fresh.length > 1) showBanner(who, body, () => navigate(`/teacher?chat=${c.id}`))
  }, [conversations, loaded, navigate])
}
