import { request } from './client'

// 시연 설정 (서버 routers/demo.py): act2 = 학부모 시나리오 카드의 2막을 띄울지. 읽기는 누구나, 바꾸기는 교사만
export type DemoSettings = { act2: boolean }

export function getDemoSettings(): Promise<DemoSettings> {
  return request<DemoSettings>('/demo/settings')
}

export function setDemoSettings(settings: DemoSettings): Promise<DemoSettings> {
  return request<DemoSettings>('/demo/settings', { method: 'POST', json: settings })
}

// 시연 기록 지우기 (교사만): 손님 학부모가 남긴 것 · 예시 아닌 민원 · 직접 넣은 할 일을 지우고 예시만 남긴다. 지운 개수
export type DemoCleanup = {
  parents: number
  students: number
  conversations: number
  messages: number
  tasks: number
  complaints: number
}

export function cleanupDemo(): Promise<DemoCleanup> {
  return request<DemoCleanup>('/demo/cleanup', { method: 'POST' })
}
