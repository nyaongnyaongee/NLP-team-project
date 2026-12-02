import { useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import { deleteTask, updateTask, type TaskPatch } from '../../api/tasks'
import type { Task } from '../../api/types'
import { formatDate, formatTimeOfDay, fromDateInput, kstDateKey, NO_DUE, toDateInput, toTimeInput } from './formatDate'

// candidate: 종료된 대화의 후보, todo: 할 일 탭, event: 캘린더 탭 (데모의 .candidate, .todo, .agenda 모양)
export type TaskVariant = 'candidate' | 'todo' | 'event'

const MAX_TITLE = 100 // 서버 TaskPatch.title 최대 길이

// 후보, 할 일, 일정이 함께 쓰는 한 줄. 어떤 버튼을 보일지는 variant 로 정한다.
export default function TaskItem({
  task,
  variant,
  onUpdated,
  onRemoved,
}: {
  task: Task
  variant: TaskVariant
  onUpdated: (task: Task) => void
  onRemoved: (id: number) => void
}) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(task.title)
  const [date, setDate] = useState(toDateInput(task.due_at))
  const [time, setTime] = useState(toTimeInput(task.due_at))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const busyRef = useRef(false) // 연타로 같은 요청이 두 번 나가는 것을 막는다
  const [todayKey] = useState(() => kstDateKey(new Date())) // 지난 날짜 · 오늘 표시용 (화면을 연 날 기준)

  async function run(action: () => Promise<void>) {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      // 다른 곳에서 이미 지워졌다면(404) 목록에서도 뺀다 (명세 3.1)
      if (e instanceof ApiError && e.status === 404) onRemoved(task.id)
      else setError(e instanceof Error ? e.message : '요청에 실패했습니다')
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  const patch = (body: TaskPatch, after?: () => void) =>
    run(async () => {
      onUpdated(await updateTask(task.kind, task.id, body))
      after?.()
    })

  const onDelete = () => {
    if (!window.confirm(`"${task.title}" 항목을 삭제할까요?`)) return
    void run(async () => {
      await deleteTask(task.kind, task.id)
      onRemoved(task.id)
    })
  }

  function startEdit() {
    setTitle(task.title)
    setDate(toDateInput(task.due_at))
    setTime(toTimeInput(task.due_at))
    setError(null)
    setEditing(true)
  }

  function onSave(e: FormEvent) {
    e.preventDefault()
    const nextTitle = title.trim()
    if (nextTitle === '') {
      setError('제목을 입력해 주세요')
      return
    }
    const body: TaskPatch = {}
    if (nextTitle !== task.title) body.title = nextTitle
    // 날짜나 시각을 바꾼 경우에만 보낸다. 날짜를 지우면 시각도 함께 지워진다.
    if (date !== toDateInput(task.due_at) || time !== toTimeInput(task.due_at)) body.due_at = fromDateInput(date, time)
    if (Object.keys(body).length === 0) {
      setEditing(false)
      return
    }
    void patch(body, () => setEditing(false))
  }

  const kindLabel = task.kind === 'todo' ? '할 일' : '일정'
  const hasDue = task.due_at !== null

  if (editing) {
    return (
      <li>
        <form className="manual-form" onSubmit={onSave}>
          <span className="tag">{kindLabel}</span>
          <label className="editor-label" htmlFor={`task-title-${task.id}`}>제목</label>
          <input
            id={`task-title-${task.id}`}
            value={title}
            maxLength={MAX_TITLE}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="form-row">
            <div>
              <label className="editor-label" htmlFor={`task-date-${task.id}`}>날짜</label>
              <input id={`task-date-${task.id}`} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="editor-label" htmlFor={`task-time-${task.id}`}>시각 (선택)</label>
              <input
                id={`task-time-${task.id}`}
                type="time"
                value={time}
                disabled={date === ''}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>
          {error && <p className="alert" role="alert">{error}</p>}
          <div className="form-actions">
            <button
              type="button"
              className="outline"
              onClick={() => {
                setError(null)
                setEditing(false)
              }}
              disabled={busy}
            >
              취소
            </button>
            <button type="submit" className="primary" disabled={busy}>
              저장
            </button>
          </div>
        </form>
      </li>
    )
  }

  const edit = (
    <button type="button" className="item-edit" onClick={startEdit} disabled={busy}>
      수정
    </button>
  )
  const del = (
    <button type="button" className="item-edit danger" onClick={onDelete} disabled={busy}>
      삭제
    </button>
  )
  const errorLine = error && <p className="alert" role="alert">{error}</p>

  if (variant === 'todo') {
    // 한 줄: 체크 · 제목 · (학생 · 날짜) ··· 수정 · 삭제. 날짜는 지났으면 빨강, 오늘이면 파랑 (완료한 것은 표시 안 함)
    const dueKey = kstDateKey(task.due_at)
    const dueTone = task.status === 'done' || !dueKey || !todayKey ? '' : dueKey < todayKey ? ' over' : dueKey === todayKey ? ' today' : ''
    const tomorrow = !dueTone && task.status !== 'done' && dueKey !== null && todayKey !== null &&
      Date.parse(dueKey) - Date.parse(todayKey) === 86_400_000
    return (
      <li className={`todo todo-row ${task.status === 'done' ? 'done' : ''}`}>
        <label className="todo-check">
          <input
            type="checkbox"
            aria-label={`${task.title} 완료`}
            checked={task.status === 'done'}
            disabled={busy}
            onChange={(e) => void patch({ status: e.target.checked ? 'done' : 'added' })}
          />
          <span className="todo-body">
            <b>{task.title}</b>
            <span className="todo-meta">
              {task.student_name && <span className="todo-who">{task.student_name}</span>}
              {hasDue && (
                <span className={`todo-due${dueTone}`} title={task.due_text ?? undefined}>
                  {dueTone === ' over' ? '지남 · ' : dueTone === ' today' ? '오늘 · ' : tomorrow ? '내일 · ' : ''}
                  {formatDate(task.due_at)}
                </span>
              )}
            </span>
          </span>
        </label>
        <span className="todo-actions">
          <button type="button" className="todo-act" onClick={startEdit} disabled={busy} aria-label={`${task.title} 수정`}>
            수정
          </button>
          <button type="button" className="todo-act danger" onClick={onDelete} disabled={busy} aria-label={`${task.title} 삭제`}>
            삭제
          </button>
        </span>
        {errorLine}
      </li>
    )
  }

  if (variant === 'event') {
    return (
      <li className="agenda">
        <span className="event-time">{hasDue ? formatTimeOfDay(task.due_at) : NO_DUE}</span>
        <div>
          <b>{task.title}</b>
          <small>
            {task.student_name ?? '반 전체'} · {task.shared ? '학부모와 공유' : '나만 보기'}
          </small>
          {errorLine}
        </div>
        <span className="task-actions">
          <button
            type="button"
            className="item-edit"
            onClick={() => void patch({ shared: !task.shared })}
            disabled={busy}
            aria-label={task.shared ? `${task.title} 공유 끄기` : `${task.title} 학부모와 공유`}
          >
            {task.shared ? '공유 끄기' : '공유'}
          </button>
          {edit}
          {del}
        </span>
      </li>
    )
  }

  // candidate
  return (
    <li className="candidate">
      <div>
        <span className="tag">{kindLabel}</span>
        <b>{task.title}</b>
        <span className="due">
          {hasDue ? `기한 · ${formatDate(task.due_at)}` : NO_DUE}
          {task.due_text && ` (${task.due_text})`}
        </span>
        {errorLine}
      </div>
      <span className="task-actions">
        <button type="button" className="add-task" onClick={() => void patch({ status: 'added' })} disabled={busy}>
          추가
        </button>
        {edit}
        {del}
      </span>
    </li>
  )
}
