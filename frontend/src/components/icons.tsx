// 하단 탭 아이콘: 데모(app-sage.html)의 SVG 를 그대로 옮겼다. 색은 currentColor 라 탭 상태에 따라 바뀐다.
import type { ReactNode } from 'react'

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const ChatIcon = () => (
  <Icon>
    <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-2 2V11.5A8.5 8.5 0 0 1 10.5 3h2a8.5 8.5 0 0 1 8.5 8.5Z" />
    <path d="M7 9h9M7 13h6" />
  </Icon>
)

export const TodoIcon = () => (
  <Icon>
    <rect x="4" y="3" width="16" height="18" rx="3" />
    <path d="m8 12 3 3 5-6" />
  </Icon>
)

export const CalendarIcon = () => (
  <Icon>
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M7 3v4m10-4v4M3 10h18M8 14h1m5 0h1m-7 3h1" />
  </Icon>
)

export const NoticeIcon = () => (
  <Icon>
    <path d="m4 10 14-6v16L4 14v-4Z" />
    <path d="M8 16v5h4l-2-5M21 9v6" />
  </Icon>
)

export const ComplaintIcon = () => (
  <Icon>
    <path d="M6 3h9l3 3v15H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
    <path d="M14 3v4h4M8 11h6M8 15h7" />
  </Icon>
)

export const StudentIcon = () => (
  <Icon>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" />
    <path d="M16 4.8a3.3 3.3 0 0 1 0 6.4M18.5 14.8c1.7.7 2.7 2.4 3 5.2" />
  </Icon>
)

export const PenIcon = () => (
  <Icon>
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
    <path d="m14.5 5.5 3 3" />
  </Icon>
)

export const RefreshIcon = () => (
  <Icon>
    <path d="M20 12a8 8 0 1 1-2.34-5.66" />
    <path d="M20 4v5h-5" />
  </Icon>
)

// 헤드셋: 학부모 하단 「담당자」 (민원 담당자와 대화) — 「대화」 말풍선과 구별
export const HeadsetIcon = () => (
  <Icon>
    <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
    <rect x="3" y="13" width="4" height="6" rx="1.5" />
    <rect x="17" y="13" width="4" height="6" rx="1.5" />
    <path d="M19 19v.5a2.5 2.5 0 0 1-2.5 2.5H13" />
  </Icon>
)

// 물음표 말풍선: 자주 묻는 질문 빈 화면
export const QuestionIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6" />
    <path d="M12 17h.01" />
  </Icon>
)

// 받은 편지함: 신청서 · 목록 빈 화면
export const InboxIcon = () => (
  <Icon>
    <path d="M4 13h4l1.5 2.5h5L16 13h4" />
    <path d="M5.5 5h13L21 13v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5z" />
  </Icon>
)

// 시계: 자주 쓰는 글 「조퇴 · 지각」
export const ClockIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icon>
)

// 깃발: 자주 쓰는 글 「체험학습 신청」
export const FlagIcon = () => (
  <Icon>
    <path d="M5 21V4" />
    <path d="M5 4h11l-2 4 2 4H5" />
  </Icon>
)
