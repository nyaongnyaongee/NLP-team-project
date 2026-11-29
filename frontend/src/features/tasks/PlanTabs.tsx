import { useNavigate } from 'react-router-dom'

// 교사 하단 「할 일」 탭 안의 「할 일 / 캘린더」 전환 (하단 메뉴를 줄이려고 두 탭을 하나로 묶음)
export default function PlanTabs({ active }: { active: 'todos' | 'calendar' }) {
  const navigate = useNavigate()
  return (
    <div className="chips board-tabs" role="group" aria-label="할 일 / 캘린더">
      <button type="button" className={active === 'todos' ? 'active' : ''} aria-pressed={active === 'todos'} onClick={() => navigate('/teacher/todos')}>
        할 일
      </button>
      <button type="button" className={active === 'calendar' ? 'active' : ''} aria-pressed={active === 'calendar'} onClick={() => navigate('/teacher/calendar')}>
        캘린더
      </button>
    </div>
  )
}
