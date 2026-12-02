import { useMemo, useRef, useState, type FormEvent } from 'react'
import { createTodo } from '../../api/tasks'
import type { Task } from '../../api/types'
import TaskItem from './TaskItem'
import { useTaskList } from './useTaskList'
import { fromDateInput, kstDateKey } from './formatDate'
import EmptyState from '../../components/EmptyState'
import { TodoIcon } from '../../components/icons'

// 교사 「투두리스트」: 할 일 앱처럼 — 진행 막대 · 빠른 추가(Enter) · 기한별 묶음(지난 · 오늘 · 내일 · 이번 주 · 나중에 · 기한 없음)
// · 완료한 것은 맨 아래 접힌 묶음. 화면 끝까지 차는 흰 판 대신 묶음마다 내용만큼의 카드.

type GroupKey = 'over' | 'today' | 'tomorrow' | 'week' | 'later' | 'none' | 'done'
const GROUPS: { key: GroupKey; label: string }[] = [
  { key: 'over', label: '지난 할 일' },
  { key: 'today', label: '오늘' },
  { key: 'tomorrow', label: '내일' },
  { key: 'week', label: '이번 주' },
  { key: 'later', label: '나중에' },
  { key: 'none', label: '기한 없음' },
  { key: 'done', label: '완료' },
]
const DAY = 86_400_000

function groupOf(t: Task, today: string): GroupKey {
  if (t.status === 'done') return 'done'
  const key = kstDateKey(t.due_at)
  if (!key) return 'none'
  const diff = Math.round((Date.parse(key) - Date.parse(today)) / DAY)
  if (diff < 0) return 'over'
  if (diff === 0) return 'today'
  if (diff === 1) return 'tomorrow'
  if (diff <= 6) return 'week'
  return 'later'
}

const WEEKDAY = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'long' })

export default function TodosTab() {
  const { tasks, loading, error, replace, remove, add } = useTaskList('todo')
  const [today] = useState(() => kstDateKey(new Date()) ?? '')
  const [todayLabel] = useState(() => WEEKDAY.format(new Date()))
  const [showDone, setShowDone] = useState(false)

  const groups = useMemo(() => {
    const out = new Map<GroupKey, Task[]>()
    for (const t of tasks) {
      const g = groupOf(t, today)
      out.set(g, [...(out.get(g) ?? []), t])
    }
    return out
  }, [tasks, today])

  const doneCount = groups.get('done')?.length ?? 0
  const remaining = tasks.length - doneCount
  const percent = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0

  return (
    <section className="todo-app">
      <div className="eyebrow">MY TO-DO LIST</div>
      <div className="todo-app-head">
        <div>
          <h2>투두리스트</h2>
          <p className="todo-app-date">{todayLabel}</p>
        </div>
        {!loading && !error && tasks.length > 0 && (
          <div className="todo-progress" aria-label={`할 일 ${tasks.length}개 중 ${doneCount}개 완료`}>
            <span className="todo-progress-text">
              <b>{remaining}</b>개 남음 · {doneCount}개 완료
            </span>
            <span className="todo-progress-bar">
              <span style={{ width: `${percent}%` }} />
            </span>
          </div>
        )}
      </div>

      <QuickAdd onAdded={add} />

      {loading && <p className="loading">불러오는 중</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      {!loading && !error && tasks.length === 0 && (
        <EmptyState size="inline" icon={<TodoIcon />} title="할 일이 비어 있어요">
          위 칸에 적고 Enter 를 누르면 바로 추가돼요. 학부모와의 대화를 종료하면 AI 가 할 일 후보를 뽑아 드려요.
        </EmptyState>
      )}

      {GROUPS.filter((g) => g.key !== 'done' && groups.get(g.key)?.length).map((g) => (
        <div key={g.key} className={`todo-group ${g.key}`}>
          <h3 className="todo-group-title">
            {g.label} <span>{groups.get(g.key)!.length}</span>
          </h3>
          <ul className="plain-list todo-card">
            {groups.get(g.key)!.map((t) => (
              <TaskItem key={t.id} task={t} variant="todo" onUpdated={replace} onRemoved={remove} />
            ))}
          </ul>
        </div>
      ))}

      {doneCount > 0 && (
        <div className="todo-group done">
          <button type="button" className="todo-group-title todo-done-toggle" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)}>
            완료 <span>{doneCount}</span> <i aria-hidden="true">{showDone ? '▴' : '▾'}</i>
          </button>
          {showDone && (
            <ul className="plain-list todo-card">
              {groups.get('done')!.map((t) => (
                <TaskItem key={t.id} task={t} variant="todo" onUpdated={replace} onRemoved={remove} />
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}

// 맨 위 빠른 추가: 제목을 적고 Enter. 날짜는 고르면 그날, 안 고르면 기한 없음.
function QuickAdd({ onAdded }: { onAdded: (t: Task) => void }) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const text = title.trim()
    if (!text || busy) return
    setBusy(true)
    setError(null)
    try {
      onAdded(await createTodo({ title: text, due_at: fromDateInput(date) }))
      setTitle('')
      setDate('')
      inputRef.current?.focus()
    } catch (err) {
      setError(err instanceof Error ? err.message : '추가하지 못했습니다')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="todo-quick-add" onSubmit={(e) => void submit(e)}>
      <span className="todo-quick-plus" aria-hidden="true">＋</span>
      <input
        ref={inputRef}
        value={title}
        maxLength={100}
        placeholder="할 일 추가 (Enter)"
        aria-label="새 할 일"
        onChange={(e) => setTitle(e.target.value)}
        disabled={busy}
      />
      <input
        type="date"
        className="todo-quick-date"
        value={date}
        aria-label="기한 (선택)"
        onChange={(e) => setDate(e.target.value)}
        disabled={busy}
      />
      <button type="submit" className="todo-quick-submit" disabled={busy || !title.trim()}>
        추가
      </button>
      {error && <p className="alert" role="alert">{error}</p>}
    </form>
  )
}
