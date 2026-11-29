import type { ReactNode } from 'react'

// 내용이 없을 때 보이는 칸: 아이콘 · 제목 · 설명 · 바로 할 일 단추. 휴대폰 · PC 공용 (design/empty-state.css).
// size: 'page' = 화면 하나를 채우는 큰 빈 화면 (PC 에서 남는 높이를 채움), 'inline' = 칸 안의 작은 빈 화면.
// ghost: 채워지면 어떤 모양일지 보여 주는 옅은 자리 표시 줄 수 (page 에서만).
export default function EmptyState({
  icon,
  title,
  children,
  action,
  size = 'page',
  ghost = 0,
}: {
  icon: ReactNode
  title: string
  children?: ReactNode // 설명
  action?: ReactNode
  size?: 'page' | 'inline'
  ghost?: number
}) {
  return (
    <div className={`empty-state ${size}`}>
      {ghost > 0 && (
        <div className="empty-ghost" aria-hidden="true">
          {Array.from({ length: ghost }, (_, i) => (
            <span key={i} className="empty-ghost-row">
              <i />
              <span>
                <em />
                <em />
              </span>
            </span>
          ))}
        </div>
      )}
      <div className="empty-state-body">
        <span className="empty-state-icon" aria-hidden="true">
          {icon}
        </span>
        <b className="empty-state-title">{title}</b>
        {children && <p className="empty-state-desc">{children}</p>}
        {action && <div className="empty-state-action">{action}</div>}
      </div>
    </div>
  )
}
