import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { closeConversation } from '../../api/conversations'
import SplitView from '../../components/SplitView'
import ConversationList from '../chat/ConversationList'
import StartConversation from '../chat/StartConversation'
import StatusFilter from '../chat/StatusFilter'
import { revealRef } from '../chat/useReveal'
import { useStatusFilter } from '../chat/useStatusFilter'
import { useConversations } from '../chat/useConversations'
import { useOpenTodoCount } from '../tasks/useOpenTodoCount'
import TeacherDashboard from './TeacherDashboard'
import TeacherThread from './TeacherThread'
import EmptyState from '../../components/EmptyState'
import { ChatIcon } from '../../components/icons'

// 교사 "대화 목록" 탭 (S2~S4 의 교사 화면). 대화를 고르면 목록 대신 그 대화방이 열리고, "‹ 대화 목록"으로 돌아온다 (데모와 같은 흐름).
export default function ConversationsTab() {
  const { conversations, loading, error, add, remove, deleteOne, refresh, markSeen, replaceOne } = useConversations()

  // 목록에서 밀어서 「종료」(할 일·일정은 뽑지 않음, 대화방에서 나중에 뽑을 수 있음) · 「삭제」(종료하고 바로 내 목록에서 지움)
  const endFromList = async (id: number, alsoDelete: boolean) => {
    setNotice(null)
    try {
      replaceOne(await closeConversation(id, false))
      if (alsoDelete) await deleteFromList(id)
      setDone(alsoDelete ? '대화를 종료하고 삭제했습니다.' : '대화를 종료했습니다. 종료된 대화에서 볼 수 있어요.')
    } catch (e) {
      setNotice(e instanceof Error ? e.message : '처리하지 못했습니다')
    }
  }
  const location = useLocation()
  const navigate = useNavigate()
  // 열린 대화는 주소(?chat=번호)에 둔다: 브라우저 뒤로 가기로 대화 목록에 돌아오고, 학생 탭에서 대화를 눌러 와도 같은 방식으로 열린다.
  const [params] = useSearchParams()
  const selectedId = Number(params.get('chat')) || null
  // 대화방에서 목록으로: 목록에서 눌러 들어왔으면 기록을 한 칸 되돌리고(뒤로 가기와 같음), 아니면(학생 탭에서 왔거나 주소로 바로 들어옴) 이 기록을 목록으로 바꾼다
  const closeThread = () => {
    if ((location.state as { fromList?: boolean } | null)?.fromList) navigate(-1)
    else navigate('.', { replace: true })
  }
  // PC 분할 화면에서는 보고 있는 대화를 목록에서 지울 수 있다. 지우는 동안 다른 대화로 옮겼으면 그대로 둔다
  const selectedRef = useRef(selectedId)
  useEffect(() => {
    selectedRef.current = selectedId
    return () => {
      selectedRef.current = null // 이 화면을 떠난 뒤에 끝난 삭제는 화면을 옮기지 않는다
    }
  }, [selectedId])
  const deleteFromList = async (id: number) => {
    await deleteOne(id)
    // 기록을 목록으로 바꿔치기하면 목록이 두 번 남아 뒤로 가기가 한 번 헛돈다. 「‹」 와 같은 방식으로 닫는다
    if (selectedRef.current === id) closeThread()
  }
  const [starting, setStarting] = useState(false)
  // 완료 안내(done)와 오류(error)는 모양과 읽어 주는 방식이 다르다
  const [message, setMessage] = useState<{ text: string; done: boolean } | null>(null)
  const setNotice = (text: string | null) => setMessage(text === null ? null : { text, done: false })
  const setDone = (text: string) => setMessage({ text, done: true })
  const { show, setShow, shown, openCount, closedCount, sortControl } = useStatusFilter(conversations) // 대화 중 / 종료된 대화
  const selected = conversations.find((c) => c.id === selectedId) ?? null
  const todoCount = useOpenTodoCount()

  // 403·404 를 받으면 안내를 남기고 목록으로 돌아온다 (명세 3.1)
  const leave = (message: string) => {
    setNotice(message)
    navigate('.', { replace: true })
  }
  const select = (id: number) => {
    markSeen(id)
    setNotice(null)
    // 이미 대화를 보고 있으면(PC 분할 화면) 기록을 바꿔치기한다: 뒤로 가기가 이전 대화가 아니라 목록으로 간다
    navigate({ search: `?chat=${id}` }, selectedId === null ? { state: { fromList: true } } : { replace: true, state: location.state })
  }

  const newButton = (
    <button
      type="button"
      className="new-conv"
      onClick={() => setStarting((v) => !v)}
      aria-expanded={starting}
    >
      {starting ? '닫기' : '＋ 새 대화'}
    </button>
  )

  const thread = selected ? (
    <TeacherThread
      key={selected.id}
      conversation={selected}
      onLeave={leave}
      onBack={() => {
        closeThread()
        void refresh() // 보는 동안 읽은 것을 목록 숫자에 반영
      }}
      onDeleted={(id) => {
        remove(id)
        closeThread()
        setDone('대화를 삭제했습니다.')
      }}
    />
  ) : null

  const list = (
    <section>
      <TeacherDashboard
        unreadCount={conversations.filter((c) => c.status === 'open' && c.unread).length}
        todoCount={todoCount}
        onOpenConversations={() => setShow('open')}
      />
      {loading && <p className="loading">불러오는 중</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      {message && (
        <p className={message.done ? 'notice-done' : 'alert'} role={message.done ? 'status' : 'alert'} ref={revealRef}>
          {message.text}
        </p>
      )}
      {!loading && !error && conversations.length === 0 && (
        <EmptyState icon={<ChatIcon />} title="아직 대화가 없어요" ghost={3} action={newButton}>
          학부모님이 메시지를 보내거나 「＋ 새 대화」로 먼저 연락하면 여기에 모여요.
        </EmptyState>
      )}
      {conversations.length > 0 ? (
        <StatusFilter show={show} setShow={setShow} openCount={openCount} closedCount={closedCount}
          shownCount={shown.length}
          sort={sortControl}
          extra={newButton} />
      ) : (
        <div className="filter-row">{newButton}</div>
      )}
      {starting && (
        <StartConversation
          role="teacher"
          onCancel={() => setStarting(false)}
          onStarted={(c) => {
            add(c)
            setStarting(false)
            setShow('open')
            select(c.id)
          }}
        />
      )}
      <ConversationList
        conversations={shown}
        selectedId={selected?.id ?? null}
        onSelect={select}
        onEnd={(id, alsoDelete) => void endFromList(id, alsoDelete)}
        onDelete={(id) =>
          void deleteFromList(id).then(
            () => setDone('대화를 삭제했습니다.'),
            (e: unknown) => setNotice(e instanceof Error ? e.message : '삭제하지 못했습니다'),
          )
        }
      />
    </section>
  )

  return <SplitView list={list} detail={thread} detailKey={selected?.id ?? null} placeholder="왼쪽 목록에서 대화를 선택하세요" />
}
