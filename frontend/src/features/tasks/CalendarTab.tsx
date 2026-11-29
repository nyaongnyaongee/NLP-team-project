import { useState } from 'react'
import { createEvent } from '../../api/tasks'
import ManualTaskForm from './ManualTaskForm'
import MonthCalendar from './MonthCalendar'
import PlanTabs from './PlanTabs'
import TaskItem from './TaskItem'
import { useTaskList } from './useTaskList'

// 교사 "캘린더" 탭: 월 달력, 날짜를 선택하면 그날의 일정. 날짜가 없는 일정은 아래에 따로 보인다.
// 「＋ 일정 추가」로 반 전체 일정을 직접 등록한다 (폼은 달력 옆 칸에, 날짜는 달력에서 고른 날). 「학부모와 공유」인 일정은 학부모 캘린더에도 보인다.
export default function CalendarTab() {
  const { tasks, loading, error, replace, remove, add } = useTaskList('event')
  const [adding, setAdding] = useState(false)

  return (
    <section>
      <PlanTabs active="calendar" />
      <div className="eyebrow">MY CALENDAR</div>
      <div className="tool-heading">
        <h2>내 일정</h2>
        <PlanTabs active="calendar" where="heading" />
        {!adding && (
          <button type="button" className="manual-add" onClick={() => setAdding(true)}>
            ＋ 일정 추가
          </button>
        )}
      </div>
      {loading && <p className="loading">불러오는 중</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      <MonthCalendar
        items={tasks}
        loading={loading || error !== null}
        renderItem={(t) => <TaskItem key={t.id} task={t} variant="event" onUpdated={replace} onRemoved={remove} />}
        emptyAction={<button type="button" className="empty-cta" onClick={() => setAdding(true)}>＋ 일정 추가</button>}
        aside={(selected) =>
          adding && (
            <ManualTaskForm
              kind="event"
              card
              initialDate={selected}
              onSubmit={createEvent}
              onCancel={() => setAdding(false)}
              onAdded={(t) => {
                add(t)
                setAdding(false)
              }}
            />
          )
        }
      />
    </section>
  )
}
