import { useSyncExternalStore } from 'react'

// 교사 새 메시지 알림: 띵 소리 + (다른 탭 · 창을 보고 있을 때) 브라우저 알림 창.
// 켜고 끄기는 이 브라우저에만 저장한다 (기본 켜짐). 화면 실시간 갱신(WebSocket)은 켜고 끄기와 상관없이 그대로다.

const KEY = 'ieum.alerts'
const listeners = new Set<() => void>()

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

let enabled = read()

export function alertsEnabled(): boolean {
  return enabled
}

export function setAlertsEnabled(next: boolean): void {
  enabled = next
  try {
    localStorage.setItem(KEY, next ? 'on' : 'off')
  } catch {
    // 저장이 막힌 브라우저(사생활 보호 창 등)는 이 탭에서만 유지
  }
  listeners.forEach((l) => l())
  if (next) {
    unlockAudio()
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') void Notification.requestPermission()
  }
}

export function useAlertsEnabled(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    alertsEnabled,
  )
}

// 브라우저는 사용자가 한 번 누르기 전엔 소리를 막는다 → 첫 클릭 · 터치에서 소리 장치를 깨워 둔다
let ctx: AudioContext | null = null
function unlockAudio(): void {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null
  }
}
if (typeof window !== 'undefined') {
  const once = () => {
    unlockAudio()
    window.removeEventListener('pointerdown', once)
    window.removeEventListener('keydown', once)
  }
  window.addEventListener('pointerdown', once)
  window.addEventListener('keydown', once)
}

// 「띵」: 짧은 두 음 (파일 없이 만든 소리)
export function playDing(): void {
  if (!ctx || ctx.state !== 'running') return
  const now = ctx.currentTime
  ;[
    [880, 0],
    [1320, 0.12],
  ].forEach(([freq, at]) => {
    const osc = ctx!.createOscillator()
    const gain = ctx!.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, now + at)
    gain.gain.exponentialRampToValueAtTime(0.25, now + at + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.35)
    osc.connect(gain).connect(ctx!.destination)
    osc.start(now + at)
    osc.stop(now + at + 0.4)
  })
}

// 새 메시지 알림. 꺼져 있으면 아무것도 안 한다. 알림 창은 화면을 안 보고 있을 때만 (보고 있으면 소리 + 목록 숫자로 충분)
export function alertNewMessage(title: string, body: string, onClick?: () => void): void {
  if (!enabled) return
  playDing()
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted' || !document.hidden) return
  try {
    const n = new Notification(title, { body, tag: 'ieum-message' })
    n.onclick = () => {
      window.focus()
      onClick?.()
      n.close()
    }
  } catch {
    // 휴대폰 Safari 등 페이지에서 알림 창을 못 만드는 브라우저는 소리만
  }
}

// 화면 위 도착 배너 (iOS 알림처럼 위에서 내려왔다가 몇 초 뒤 올라감). 알림이 꺼져 있으면 안 띄운다.
export type Banner = { id: number; title: string; body: string; onClick?: () => void }
let banner: Banner | null = null
let bannerSeq = 0
const bannerListeners = new Set<() => void>()

export function showBanner(title: string, body: string, onClick?: () => void): void {
  if (!enabled) return
  banner = { id: ++bannerSeq, title, body, onClick }
  bannerListeners.forEach((l) => l())
}

export function dismissBanner(id: number): void {
  if (banner?.id !== id) return
  banner = null
  bannerListeners.forEach((l) => l())
}

export function useBanner(): Banner | null {
  return useSyncExternalStore(
    (l) => {
      bannerListeners.add(l)
      return () => bannerListeners.delete(l)
    },
    () => banner,
  )
}
