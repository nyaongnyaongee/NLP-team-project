import type { ComplaintStatus } from '../../api/types'

// 민원 상태 배지의 색 이름 (design.md G11). 상태는 색과 함께 글자로도 보인다.
export const STATUS_TONE: Record<ComplaintStatus, string> = {
  received: 'warning',
  in_progress: 'progress',
  completed: 'success',
}
