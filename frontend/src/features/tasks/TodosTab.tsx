import { useState } from 'react'
import { createTodo } from '../../api/tasks'
import ManualTaskForm from './ManualTaskForm'
import PlanTabs from './PlanTabs'
import TaskItem from './TaskItem'
import { useTaskList } from './useTaskList'
import EmptyState from '../../components/EmptyState'
import { TodoIcon } from '../../components/icons'

// 교사 "할 일" 탭: 추가된 할 일 목록, 체크(done), 수정, 삭제, 미완료 개수, 「＋ 할 일 추가」로 직접 등록
export default function TodosTab() {
  const { tasks, loading, error, replace, remove, add } = useTaskList('todo')
  const [adding, setAdding] = useState(false)
  const remaining = tasks.filter((t) => t.status === 'added').length

  return (
    <section>
      <PlanTabs active="todos" />
      <div className="eyebrow">MY TO-DO LIST</div>
      <div className="tool-heading">
        <h2>
          오늘의 할 일 {!loading && !error && <span className="count">{remaining}</span>}
        </h2>
        <PlanTabs active="todos" where="heading" />
        {!adding && (
          <button type="button" className="manual-add" onClick={() => setAdding(true)}>
            ＋ 할 일 추가
          </button>
        )}
      </div>
      {adding && (
        <ManualTaskForm
          kind="todo"
          onSubmit={(input) => createTodo({ title: input.title, due_at: input.due_at })}
          onCancel={() => setAdding(false)}
          onAdded={(t) => {
            add(t)
            setAdding(false)
          }}
        />
      )}
      {loading && <p className="loading">불러오는 중</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="page-panel">
      {/* PC: 제목 아래 화면 끝까지 차는 흰 판 (안에서만 스크롤). 휴대폰은 display: contents — design/desktop.css */}
      {!loading && !error && tasks.length === 0 && (
        <EmptyState
          icon={<TodoIcon />}
          title="할 일이 비어 있어요"
          ghost={3}
          action={!adding && <button type="button" className="empty-cta" onClick={() => setAdding(true)}>＋ 할 일 추가</button>}
        >
          학부모와의 대화를 종료하면 AI가 준비물 · 제출물 같은 할 일 후보를 뽑아 드려요. 직접 추가할 수도 있어요.
        </EmptyState>
      )}
      <ul className="plain-list">
        {tasks.map((t) => (
          <TaskItem key={t.id} task={t} variant="todo" onUpdated={replace} onRemoved={remove} />
        ))}
      </ul>
      </div>
    </section>
  )
}
