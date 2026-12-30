'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useFormStatus } from 'react-dom'

export function Send({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus()
  return (
    <button className="primary" disabled={pending}>
      {pending ? '처리 중…' : children}
    </button>
  )
}
export function Refresh({ end, activity }: { end: number; activity?: string }) {
  const router = useRouter()
  const [left, set] = useState('')
  useEffect(() => {
    const tick = () => {
      const t = Math.ceil((end - Date.now()) / 1000)
      if (t <= 0) {
        set('마감')
        return
      }
      set(
        [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60]
          .map((n) => String(n).padStart(2, '0'))
          .join(':'),
      )
    }
    tick()
    const timer = setInterval(tick, 1000)
    const controller = new AbortController()
    let pending = false
    async function check() {
      if (pending || document.hidden || activity === undefined) return
      pending = true
      try {
        const res = await fetch('/api/activity', {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (!res.ok) return
        const info = await res.json()
        if (info.start + 28800000 !== end || info.activity !== activity)
          router.refresh()
      } catch {
        /* Retry on the next interval. */
      } finally {
        pending = false
      }
    }
    const sync = setInterval(check, 4000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      clearInterval(sync)
      controller.abort()
      document.removeEventListener('visibilitychange', check)
    }
  }, [end, router, activity])
  return <strong className="tabular-nums">{left}</strong>
}
export function Upload({ required = false }: { required?: boolean }) {
  const [preview, set] = useState('')
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )
  return (
    <label>
      이미지 · JPG, PNG, WebP (4MB 이하)
      <input
        type="file"
        name="image"
        required={required}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f && f.size > 4000000) {
            alert('4MB 이하로 골라줘.')
            e.target.value = ''
            set('')
            return
          }
          set(f ? URL.createObjectURL(f) : '')
        }}
      />
      {preview && (
        <img
          className="max-h-48 rounded-xl"
          src={preview}
          alt="선택한 이미지 미리보기"
        />
      )}
    </label>
  )
}
export function Login({
  enabled,
  local,
  next,
}: {
  enabled: string[]
  local: boolean
  next: string
}) {
  const [msg, set] = useState('')
  const [signup, toggle] = useState(true)
  async function post(path: string, data: object) {
    set('')
    try {
      const r = await fetch('/api/auth/' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!r.ok) {
        set('계정과 비밀번호를 확인해 줘. 이미 가입했다면 로그인해 줘.')
        return
      }
      const result = await r.json()
      location.assign(result.url || next)
    } catch {
      set('로그인 서버에 연결하지 못했어.')
    }
  }
  return (
    <section className="panel max-w-lg mx-auto">
      <h1>미션잼 로그인</h1>
      {Object.entries({
        google: 'Google',
        kakao: '카카오',
        github: 'GitHub',
      }).map(([provider, name]) => (
        <button
          key={provider}
          className="social"
          disabled={!enabled.includes(provider)}
          onClick={() =>
            post('sign-in/social', { provider, callbackURL: next })
          }
        >
          {name}로 계속하기 {!enabled.includes(provider) && '· 연결 전'}
        </button>
      ))}
      {local && (
        <form
          className="fields mt-7"
          onSubmit={(e) => {
            e.preventDefault()
            const data = new FormData(e.currentTarget)
            void post(signup ? 'sign-up/email' : 'sign-in/email', {
              email: data.get('email'),
              password: data.get('password'),
              ...(signup ? { name: '참가자' } : {}),
            })
          }}
        >
          <strong>로컬 테스트 계정</strong>
          <input
            aria-label="이메일"
            name="email"
            type="email"
            required
            placeholder="테스트 이메일"
          />
          <input
            aria-label="비밀번호"
            type="password"
            name="password"
            minLength={8}
            required
            placeholder="비밀번호 8자 이상"
          />
          <button className="primary">
            {signup ? '테스트 계정 만들기' : '로그인'}
          </button>
          <button type="button" onClick={() => toggle(!signup)}>
            {signup ? '이미 가입했어' : '새 계정 만들기'}
          </button>
        </form>
      )}
      <p role="alert">{msg}</p>
    </section>
  )
}
export function Logout() {
  return (
    <button
      onClick={async () => {
        const r = await fetch('/api/auth/sign-out', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        })
        if (r.ok) location.assign('/')
      }}
    >
      로그아웃
    </button>
  )
}
