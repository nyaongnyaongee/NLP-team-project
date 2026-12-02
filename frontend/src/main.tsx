import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
// 디자인: 데모의 CSS 를 수정 없이 복사한 두 파일(sky-*) + 앱 CSS. 값은 tokens.css (design.md). 폰트 파일 위치는 src/design/fonts/README.md
import './design/sky-tokens.css'
import './design/sky-app.css'
import './design/tokens.css' // 공통 토큰: 색 · 글자 · 간격 · 모서리 (design.md)
import './design/app-layout.css'
import './design/ios-polish.css' // 공통 모양: 버튼 · 입력창 · 배지 · 전환 · 포커스 · 대화방 · 카드
import './design/look.css' // 시안 느낌 (큰 로고 머리 · 메시지 작성 · 교사 인사 · 배지 탭)
import './design/home-clean.css' // 대화 목록 첫 화면 정리 (인사 한 줄 · 숫자 띠 · 묶은 목록)
import './design/demo-cards.css' // 시연 역할 카드 (학부모 카드 · 교사 QR 포스터)
import './design/complaints.css' // 민원 이관 신청서 · 보고서 · 담당자 채팅
import './design/notice-board.css' // 공지사항 · 댓글 · 자주 묻는 질문
import './design/page-clean.css' // 화면 제목 통일 (한 줄 제목 · 개수 알약)
import './design/empty-state.css' // 빈 화면 (아이콘 · 제목 · 설명 · 단추)
import './design/calendar.css' // 월 달력 (휴대폰 점 · PC 큰 달력)
import './design/desktop.css' // PC: 왼쪽 세로 막대 + 화면 끝까지 쓰는 내용 (넓은 화면에서만, 마지막에 읽어야 함)
import './design/todo-list.css' // 투두리스트 한 줄 목록 (desktop.css 뒤)
import './design/tablet.css' // 패드 세로: 폰 틀을 풀고 화면 전체 (desktop.css 뒤)
import './design/login.css' // 로그인 화면 (PC 는 소개 · 카드 두 칸, desktop.css 뒤에 읽어야 함)

// 서비스워커(앱 셸 캐시): 운영 빌드에서만 등록한다. 개발 중 옛 화면이 남지 않게. 실패해도 앱에는 영향 없다.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
