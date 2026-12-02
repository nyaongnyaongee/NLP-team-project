import { useEffect } from 'react'
import { dismissBanner, useBanner } from '../../realtime/alerts'

const SHOW_MS = 5000

// 교사 화면 위 도착 배너: 학부모 새 글이 읽을 수 있게 되면 위에서 내려왔다가 5초 뒤 올라간다. 누르면 그 대화방으로.
export default function MessageBanner() {
  const banner = useBanner()

  useEffect(() => {
    if (!banner) return
    const t = window.setTimeout(() => dismissBanner(banner.id), SHOW_MS)
    return () => window.clearTimeout(t)
  }, [banner])

  if (!banner) return null
  return (
    <div className="msg-banner-wrap" role="status" aria-live="polite">
      <button
        key={banner.id}
        type="button"
        className="msg-banner"
        onClick={() => {
          banner.onClick?.()
          dismissBanner(banner.id)
        }}
      >
        <span className="msg-banner-icon" aria-hidden="true">💬</span>
        <span className="msg-banner-text">
          <span className="msg-banner-top">
            <b>{banner.title}</b>
            <small>지금</small>
          </span>
          <span className="msg-banner-body">{banner.body}</span>
        </span>
      </button>
    </div>
  )
}
