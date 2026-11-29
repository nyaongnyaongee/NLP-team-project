import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { HOME_PATH } from '../../auth/roles'
import AppShell, { SCHOOL_NAME } from '../../components/AppShell'
import { ChatIcon, ComplaintIcon, TodoIcon } from '../../components/icons'
import logo from '../../design/ieum-logo.png'

const BAD_CREDENTIALS = '아이디 또는 비밀번호가 틀렸습니다'

export default function LoginPage() {
  const { session, login } = useAuth()
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // 이미 로그인했으면 자기 시작 화면으로
  if (session) return <Navigate to={HOME_PATH[session.role]} replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (loginId.trim() === '' || password === '') {
      setError('아이디와 비밀번호를 입력해 주세요') // 비어 있으면 요청을 보내지 않는다
      return
    }
    setBusy(true)
    setError(null)
    try {
      await login(loginId.trim(), password)
      // 성공하면 session 이 생겨 위의 Navigate 가 이동시킨다.
    } catch (e) {
      // 어느 쪽이 틀렸는지 알려 주지 않는다. 연결 문제 등은 해당 문장을 그대로 보여 준다.
      if (e instanceof ApiError && e.status !== 401) setError(e.message)
      else setError(BAD_CREDENTIALS)
      setBusy(false)
    }
  }

  return (
    <AppShell title="이음 로그인">
      {/* PC: 왼쪽 소개 | 오른쪽 로그인 카드. 휴대폰: 제목 아래 카드 하나 (소개 목록 · 큰 로고는 숨김). design/login.css */}
      <div className="login-page">
        <aside className="login-hero">
          <span className="logo-lockup ieum-lockup login-hero-logo" role="img" aria-label="이음">
            <img className="ieum-art" src={logo} alt="" width={216} height={130} />
          </span>
          <h2 className="login-title">
            소통은 부드럽게,
            <br />
            업무는 간편하게
          </h2>
          <p className="login-lead">{SCHOOL_NAME} 선생님과 학부모님을 잇는 소통 공간, 이음</p>
          <ul className="login-points">
            <li>
              <span className="login-point-ico"><ChatIcon /></span>
              <span><b>거친 말은 부드럽게</b>학부모 메시지를 AI가 다듬어 선생님께 전해요</span>
            </li>
            <li>
              <span className="login-point-ico"><TodoIcon /></span>
              <span><b>할 일 · 일정은 알아서</b>대화 속 준비물 · 약속을 할 일과 달력으로 정리해요</span>
            </li>
            <li>
              <span className="login-point-ico"><ComplaintIcon /></span>
              <span><b>부당한 민원은 담당자에게</b>근거 보고서와 함께 민원 담당자에게 넘겨요</span>
            </li>
          </ul>
        </aside>

        <div className="login-panel">
          <div className="login-card">
            <h3>로그인</h3>
            <p className="login-card-sub">학교에서 받은 아이디로 들어오세요</p>
            <form className="manual-form login-form" onSubmit={onSubmit} noValidate>
              <label className="editor-label" htmlFor="login-id">아이디</label>
              <input
                id="login-id"
                aria-describedby={error ? 'login-error' : undefined}
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                placeholder="아이디"
              />
              <label className="editor-label" htmlFor="login-password">비밀번호</label>
              <input
                id="login-password"
                aria-describedby={error ? 'login-error' : undefined}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="비밀번호"
              />
              {error && <p id="login-error" className="alert" role="alert">{error}</p>}
              <button type="submit" className="primary" disabled={busy}>
                {busy ? (<><span className="spinner" />로그인 중</>) : '로그인'}
              </button>
            </form>
            <p className="join-link">
              학부모이신가요? <Link to="/join">초대 코드로 시작하기</Link>
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
