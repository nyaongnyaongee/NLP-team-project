import { useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { listComplaintChats } from '../../api/complaints'
import type { ComplaintChatSummary } from '../../api/types'
import SplitView from '../../components/SplitView'
import { useSync } from '../../realtime/useSync'
import { formatTime } from '../chat/formatTime'
import { useResource } from '../chat/useResource'
import ComplaintChatThread from '../complaints/ComplaintChatThread'
import { STATUS_TONE } from '../complaints/statusTone'
import EmptyState from '../../components/EmptyState'
import { HeadsetIcon } from '../../components/icons'

const EMPTY: ComplaintChatSummary[] = []

// 학부모에게는 담당자와의 별도 채팅만 보인다. 교사의 신청 사유, 원문 증거, AI 보고서는 이 API에 포함되지 않는다.
export default function ParentComplaintChat() {
  const load = useCallback(() => listComplaintChats('parent'), [])
  const { data: chats, loaded, error, refresh } = useResource(load, EMPTY)
  useSync('parent-complaint-chat-list', refresh, (event) => event.type === 'complaints')

  const [params] = useSearchParams()
  const navigate = useNavigate()
  const selectedId = Number(params.get('case')) || null
  const selected = chats.find((chat) => chat.case_id === selectedId)

  const thread = selected ? (
    <ComplaintChatThread
      // 민원마다 새로 만든다: 없으면 쓰던 글이 다른 민원 채팅에 남아 그쪽으로 보내질 수 있다
      key={selected.case_id}
      caseId={selected.case_id}
      channel="parent"
      counterpartName={selected.counterpart_name || '민원 담당자'}
      status={selected.status}
      onBack={() => {
        navigate('/parent/support')
        void refresh()
      }}
    />
  ) : null

  const list = (
    <section>
      <div className="eyebrow">SCHOOL SUPPORT TEAM</div>
      <div className="notice-heading"><h2>민원 담당자와 대화</h2></div>
      <p className="sub">담당자가 연락한 대화가 여기에 표시됩니다.</p>
      {!loaded && !error && <p className="loading">불러오는 중</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      {loaded && !error && chats.length === 0 && <EmptyState icon={<HeadsetIcon />} title="담당자와의 대화가 아직 없어요" ghost={2}>
        학교 민원 담당자가 연락을 드리면 여기에서 대화할 수 있어요.
      </EmptyState>}
      {chats.map((chat) => (
        <button
          type="button"
          className="report-card"
          key={chat.case_id}
          aria-current={chat.case_id === selected?.case_id ? 'true' : undefined}
          // 이미 대화를 보고 있으면(PC 분할 화면) 기록을 바꿔치기한다: 뒤로 가기가 목록으로 간다
          onClick={() => navigate(`/parent/support?case=${chat.case_id}`, { replace: selectedId !== null })}
        >
          <span className="report-card-top">
            <span className={`tag ${STATUS_TONE[chat.status]}`}>{chat.status === 'completed' ? '처리 완료' : '진행 중'}</span>
            {chat.last_message_at && <small>{formatTime(chat.last_message_at)}</small>}
          </span>
          <h3>{chat.counterpart_name || '민원 담당자'}</h3>
          <p>{chat.last_message_text || '대화를 열어 담당자에게 메시지를 보낼 수 있어요.'}</p>
        </button>
      ))}
    </section>
  )

  return <SplitView list={list} detail={thread} detailKey={selected?.case_id ?? null} placeholder="왼쪽 목록에서 대화를 선택하세요" />
}
