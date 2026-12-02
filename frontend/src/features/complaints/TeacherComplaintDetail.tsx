import { useCallback } from 'react'
import { getComplaint } from '../../api/complaints'
import type { ComplaintCaseDetail } from '../../api/types'
import { useSync } from '../../realtime/useSync'
import { formatTime } from '../chat/formatTime'
import { useResource } from '../chat/useResource'

// 교사 「내 이관 신청」 카드를 눌렀을 때 그 카드 안에 펼쳐지는 내역: 진행 상황 · 내가 보낸 사유 · 고른 대화(교사에게 보였던 그대로).
// 교사가 열어도 상태는 바뀌지 않는다 (접수됨 → 진행 중은 담당자가 열 때만). 원문 · AI 보고서는 담당자용이라 안 보인다.
export default function TeacherComplaintDetail({ caseId }: { caseId: number }) {
  const load = useCallback(() => getComplaint(caseId), [caseId])
  const { data: complaint, loaded, error, refresh } = useResource<ComplaintCaseDetail | null>(load, null)
  useSync(`teacher-complaint-${caseId}`, refresh, (event) => event.type === 'complaints')

  return (
    <div className="complaint-inline-detail">
      {!loaded && !error && <p className="loading">신청 내역 불러오는 중</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      {complaint && (
        <>
          <p className="complaint-progress">
            {complaint.status === 'received'
              ? '담당자가 아직 신청서를 열지 않았어요. 열면 진행 중으로 바뀌고 담당자와 채팅할 수 있어요.'
              : complaint.status === 'in_progress'
                ? `담당자가 ${complaint.started_at ? formatTime(complaint.started_at) + '에 ' : ''}신청서를 열었어요.`
                : `${complaint.completed_at ? formatTime(complaint.completed_at) + '에 ' : ''}처리가 끝났어요.`}
          </p>
          <h4>내가 적은 이관 사유</h4>
          <p className="complaint-reason-text">{complaint.reason}</p>

          <h4>선택한 대화 {complaint.conversations.length}건</h4>
          <p className="complaint-hint">신청할 때 내게 보였던 문장이에요. 담당자는 학부모 원문도 함께 봐요.</p>
          {complaint.conversations.map((conversation) => (
            <details key={conversation.id} className="cx-conv">
              <summary>
                <span>대화 #{conversation.id} · {conversation.student_name}</span>
                <small>{conversation.status === 'open' ? '진행 중' : '종료됨'} · 메시지 {conversation.messages.length}건</small>
              </summary>
              <ol className="cx-thread">
                {conversation.messages.map((message) => {
                  const mine = message.who === 'teacher'
                  const body = message.text ?? (message.status === 'pending' ? '정제 중이던 메시지' : '내게 전달되지 않은 메시지')
                  const muted = message.text === null || message.text === '차단된 메시지입니다'
                  return (
                    <li key={message.id} className={`cx-msg${mine ? ' mine' : ''}`}>
                      <div className={`cx-bubble${muted ? ' muted' : ''}`}>{body}</div>
                      <time dateTime={message.created_at}>
                        {mine ? '나' : '학부모'} · {formatTime(message.created_at)}
                      </time>
                    </li>
                  )
                })}
              </ol>
            </details>
          ))}
        </>
      )}
    </div>
  )
}
