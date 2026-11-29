import { useMemo, useState, type ReactNode } from 'react'
import EmptyState from '../../components/EmptyState'
import { CalendarIcon } from '../../components/icons'
import { kstDateKey } from './formatDate'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const pad = (n: number) => String(n).padStart(2, '0')
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
const MAX_CHIPS = 2 // PC 날짜 칸에 이름으로 보일 일정 수 (나머지는 「+N」)

// 한국 시각 기준 오늘의 { 연, 월(1~12) }
function todayMonth() {
  const [y, m] = (kstDateKey(new Date()) ?? '1970-01').split('-').map(Number)
  return { y, m }
}

type Dated = { id: number; due_at: string | null; title: string }
type Cell = { key: string; y: number; m: number; d: number; weekday: number; inMonth: boolean }

// 그 달을 덮는 주(일~토) 전체의 칸. 앞뒤 달 날짜도 채운다 (UTC 로 계산해 기기 시간대에 영향받지 않게).
function monthCells(y: number, m: number): Cell[] {
  const first = new Date(Date.UTC(y, m - 1, 1))
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const weeks = Math.ceil((first.getUTCDay() + daysInMonth) / 7)
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1, 1 - first.getUTCDay() + i))
    const cy = d.getUTCFullYear()
    const cm = d.getUTCMonth() + 1
    return { key: keyOf(cy, cm, d.getUTCDate()), y: cy, m: cm, d: d.getUTCDate(), weekday: d.getUTCDay(), inMonth: cm === m }
  })
}

// 월 달력 + 고른 날의 일정 + 날짜 없는 일정 (교사 · 학부모 캘린더 공용). 한 줄을 어떻게 그릴지는 renderItem 이 정한다.
// 휴대폰: 작은 달력(일정 있는 날은 점) 아래에 고른 날 목록. PC: 화면 높이를 채운 큰 달력(칸 안에 일정 이름) | 고른 날 목록 (design/calendar.css).
export default function MonthCalendar<T extends Dated>({
  items,
  loading,
  renderItem,
  emptyAction,
  aside,
}: {
  items: T[]
  loading: boolean
  renderItem: (item: T) => ReactNode
  emptyAction?: ReactNode // 고른 날에 일정이 없을 때 보일 단추 (교사: 「＋ 일정 추가」)
  aside?: (selected: string | null) => ReactNode // 주면 옆 칸(휴대폰은 달력 아래)에 목록 대신 이것 (교사: 일정 추가 폼)
}) {
  const [todayKey] = useState(() => kstDateKey(new Date())) // 화면을 연 날 기준 (그리는 동안 바뀌지 않게)
  const [cursor, setCursor] = useState(todayMonth)
  const [selected, setSelected] = useState<string | null>(todayKey)

  const { byDay, undated } = useMemo(() => {
    const byDay = new Map<string, T[]>()
    const undated: T[] = []
    for (const t of items) {
      const key = kstDateKey(t.due_at)
      if (key === null) undated.push(t)
      else byDay.set(key, [...(byDay.get(key) ?? []), t])
    }
    return { byDay, undated }
  }, [items])

  const cells = useMemo(() => monthCells(cursor.y, cursor.m), [cursor])
  const weeks = cells.length / 7

  const move = (delta: number) =>
    setCursor(({ y, m }) => {
      const d = new Date(Date.UTC(y, m - 1 + delta, 1))
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 }
    })
  const goToday = () => {
    setCursor(todayMonth())
    setSelected(todayKey)
  }
  const pick = (c: Cell) => {
    setSelected(c.key)
    if (!c.inMonth) setCursor({ y: c.y, m: c.m })
  }

  const asideContent = aside?.(selected)
  const selectedItems = selected ? (byDay.get(selected) ?? []) : []
  const selectedLabel = selected
    ? `${Number(selected.slice(5, 7))}월 ${Number(selected.slice(8, 10))}일 (${WEEKDAYS[new Date(`${selected}T00:00:00Z`).getUTCDay()]})`
    : ''

  return (
    <div className="mcal">
      <div className="mcal-board">
        <div className="mcal-head">
          <b className="mcal-title">
            {cursor.y}년 {cursor.m}월
          </b>
          <div className="mcal-nav">
            <button type="button" onClick={() => move(-1)} aria-label="이전 달">
              ‹
            </button>
            <button type="button" className="mcal-today" onClick={goToday}>
              오늘
            </button>
            <button type="button" onClick={() => move(1)} aria-label="다음 달">
              ›
            </button>
          </div>
        </div>
        <div className="mcal-weekdays" aria-hidden="true">
          {WEEKDAYS.map((w, i) => (
            <span key={w} className={i === 0 ? 'sun' : i === 6 ? 'sat' : ''}>
              {w}
            </span>
          ))}
        </div>
        <div className="mcal-grid" style={{ gridTemplateRows: `repeat(${weeks}, minmax(0, 1fr))` }}>
          {cells.map((c) => {
            const list = byDay.get(c.key) ?? []
            const cls = [
              'mcal-day',
              c.inMonth ? '' : 'out',
              c.key === todayKey ? 'today' : '',
              c.key === selected ? 'selected' : '',
              c.weekday === 0 ? 'sun' : c.weekday === 6 ? 'sat' : '',
              list.length > 0 ? 'has' : '',
            ]
              .filter(Boolean)
              .join(' ')
            return (
              <button
                key={c.key}
                type="button"
                className={cls}
                onClick={() => pick(c)}
                aria-pressed={c.key === selected}
                aria-label={`${c.m}월 ${c.d}일${list.length > 0 ? `, 일정 ${list.length}개` : ''}`}
              >
                <span className="mcal-num">{c.d}</span>
                {list.length > 0 && (
                  <span className="mcal-events" aria-hidden="true">
                    {list.slice(0, MAX_CHIPS).map((t) => (
                      <span key={t.id} className="mcal-chip">
                        {t.title}
                      </span>
                    ))}
                    {list.length > MAX_CHIPS && <span className="mcal-more">+{list.length - MAX_CHIPS}</span>}
                  </span>
                )}
                {list.length > 0 && <i className="mcal-dot" aria-hidden="true" />}
              </button>
            )
          })}
        </div>
      </div>

      <div className="mcal-side">
        {asideContent}
        {!asideContent && selected && (
          <div className="mcal-day-list">
            <div className="section-title">
              <h3>{selectedLabel}</h3>
              <span>{selectedItems.length}개</span>
            </div>
            {!loading && selectedItems.length === 0 && (
              <EmptyState size="inline" icon={<CalendarIcon />} title="이 날은 일정이 없어요" action={emptyAction} />
            )}
            <ul className="plain-list">{selectedItems.map(renderItem)}</ul>
          </div>
        )}

        {!asideContent && undated.length > 0 && (
          <div className="mcal-day-list">
            <div className="section-title">
              <h3>날짜 미정</h3>
              <span>{undated.length}개</span>
            </div>
            <ul className="plain-list">{undated.map(renderItem)}</ul>
          </div>
        )}
      </div>
    </div>
  )
}
