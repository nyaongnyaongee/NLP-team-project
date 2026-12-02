import { Link } from 'react-router-dom'

// 교사 「학생」 탭 위: 학부모 입장 QR 로 가는 버튼 하나.
// 초대 코드는 화면에 보이지 않는다 — 시연 QR(/teacher/cards) 주소에 코드가 들어 있어 학부모는 이름만 적고 들어온다.
export default function InviteCard() {
  return (
    <section className="invite-card">
      <div className="invite-row">
        <div>
          <small>학부모 입장</small>
          <b>QR 을 찍고 이름만 적으면 바로 들어와요</b>
        </div>
        <Link to="/teacher/cards" className="notice-create">
          🎭 QR 보기
        </Link>
      </div>
    </section>
  )
}
