import { useMemo } from 'react'
import { Link, Route, Routes, useParams } from 'react-router-dom'
import { listNotices } from '../../api/notices'
import type { Notice } from '../../api/types'
import { useNoticeSync } from '../../realtime/useNoticeSync'
import { formatTime } from '../chat/formatTime'
import { useResource } from '../chat/useResource'
import FaqBoard from '../faq/FaqBoard'
import BoardTabs from '../faq/BoardTabs'
import NoticeComments from './NoticeComments'
import NoticeView from './NoticeView'
import { editedAfterSend } from './noticeEdited'
import EmptyState from '../../components/EmptyState'
import { NoticeIcon } from '../../components/icons'

const NO_NOTICES: Notice[] = []
const BASE = '/parent/notices'

// 학부모 "공지사항" 탭: 게시된 공지의 목록과 상세.
// 목록(본문 포함)을 한 번 읽어 상세도 거기서 찾는다. 게시·수정·삭제 알림이 오면 목록을 다시 읽는다.
export default function ParentNotices() {
  const { data, loaded, error, refresh } = useResource(listNotices, NO_NOTICES)
  useNoticeSync(refresh)
  const loading = !loaded && error === null
  // 서버가 게시된 것만 주지만, 초안이 학부모 화면에 나오는 일이 없도록 한 번 더 거른다.
  const notices = useMemo(() => data.filter((n) => n.status === 'sent'), [data])

  return (
    <section>
      <Routes>
        <Route
          index
          element={
            <div>
              <BoardTabs base={BASE} active="notice" />
              <div className="eyebrow">CLASS NOTICE BOARD</div>
              <div className="notice-heading">
                <h2>
                  우리 반 공지사항 <span className="count">{notices.length}</span>
                </h2>
                <BoardTabs base={BASE} active="notice" where="heading" />
              </div>
              {loading && <p className="loading">불러오는 중</p>}
              {error && <p className="alert" role="alert">{error}</p>}
              <div className="page-panel">
              {!loading && !error && notices.length === 0 && <EmptyState icon={<NoticeIcon />} title="아직 올라온 공지가 없어요" ghost={2}>
                  선생님이 공지를 올리면 여기에 모이고, 알림으로도 알려 드려요.
                </EmptyState>}
              {notices.map((n) => (
                <article key={n.id} className="notice-card">
                  <Link className="notice-link" to={`${BASE}/${n.id}`}>
                    <span className="tag">학급 공지</span>
                    <h3>{n.title}</h3>
                    <p>{n.body}</p>
                    {n.sent_at && (
                      <small>
                        {formatTime(n.sent_at)}
                        {editedAfterSend(n) && ' · 수정됨'}
                        {(n.comment_count ?? 0) > 0 && ` · 댓글 ${n.comment_count}`}
                      </small>
                    )}
                  </Link>
                  <div className="notice-foot">
                    <Link className="notice-detail" to={`${BASE}/${n.id}`}>
                      자세히 보기 →
                    </Link>
                  </div>
                </article>
              ))}
              </div>
            </div>
          }
        />
        <Route
          path="faq"
          element={
            <div>
              <BoardTabs base={BASE} active="faq" />
              <FaqBoard editable={false} tabs={<BoardTabs base={BASE} active="faq" where="heading" />} />
            </div>
          }
        />
        <Route path=":id" element={<ParentNoticeDetail notices={notices} loading={loading} />} />
      </Routes>
    </section>
  )
}

function ParentNoticeDetail({ notices, loading }: { notices: Notice[]; loading: boolean }) {
  const { id } = useParams()
  const notice = notices.find((n) => String(n.id) === id) ?? null
  if (loading) return <p className="loading">불러오는 중</p>
  return (
    <div>
      <Link className="back" to={BASE}>
        ‹ 공지사항
      </Link>
      {notice ? (
        // PC: 왼쪽 공지 판 | 오른쪽 댓글 판. 휴대폰은 위아래 (notice-split 은 display: contents)
        <div className="notice-split">
          <div className="notice-split-main">
            <NoticeView notice={notice} />
          </div>
          <div className="notice-split-side">
            <NoticeComments noticeId={notice.id} />
          </div>
        </div>
      ) : <p className="alert" role="alert">찾을 수 없습니다</p>}
    </div>
  )
}
