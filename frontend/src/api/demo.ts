import { request } from './client'

// 시연 설정 (서버 routers/demo.py): act2 = 학부모 시나리오 카드의 2막을 띄울지. 읽기는 누구나, 바꾸기는 교사만
export type DemoSettings = { act2: boolean }

export function getDemoSettings(): Promise<DemoSettings> {
  return request<DemoSettings>('/demo/settings')
}

export function setDemoSettings(settings: DemoSettings): Promise<DemoSettings> {
  return request<DemoSettings>('/demo/settings', { method: 'POST', json: settings })
}
