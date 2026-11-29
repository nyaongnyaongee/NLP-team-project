import type { ReactNode } from 'react'
import { useMatch, useNavigate } from 'react-router-dom'

// also = 이 탭이 켜져 보일 다른 주소 하나 (예: 「할 일」 탭은 /teacher/calendar 에서도 켜짐)
export type NavItem = { to: string; label: string; icon: ReactNode; end?: boolean; badge?: number; also?: string }

// 데모의 하단 탭(.bottom). 데모 CSS 가 .bottom button 에만 모양을 주므로 버튼으로 만들고, 누르면 주소를 바꾼다.
function NavButton({ item }: { item: NavItem }) {
  const own = useMatch({ path: item.to, end: item.end ?? false })
  const other = useMatch({ path: item.also ?? item.to, end: false })
  const match = own || (item.also ? other : null)
  const navigate = useNavigate()
  return (
    <button
      type="button"
      className={match ? 'active' : ''}
      aria-current={match ? 'page' : undefined}
      onClick={() => navigate(item.to)}
    >
      <span className="ico">{item.icon}</span>
      <span className="nav-label">
        {item.label}
        {item.badge !== undefined && item.badge > 0 && (
          <span className="badge" aria-label={`${item.badge}개`}>
            {item.badge > 99 ? '99+' : item.badge}
          </span>
        )}
      </span>
    </button>
  )
}

export default function BottomNav({ items, label }: { items: NavItem[]; label: string }) {
  return (
    <nav className="bottom" aria-label={label}>
      {items.map((item) => (
        <NavButton key={item.to} item={item} />
      ))}
    </nav>
  )
}
