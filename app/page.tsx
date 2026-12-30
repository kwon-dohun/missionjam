'use client'
import { useEffect, useState } from 'react'
import type { Round } from '../lib/round'

const colors = { plane: '#2343f5', plant: '#00564b', ramen: '#b52d19' }
const periods = ['오전 06–14', '오후 14–22', '심야 22–06']

export default function Home() {
  const [round, setRound] = useState<Round>()
  const [left, setLeft] = useState(0)
  const [message, setMessage] = useState('미션을 불러오는 중…')
  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function refresh() {
      setRound(undefined)
      try {
        const res = await fetch('/api/round', {
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!res.ok)
          throw Error(
            res.status === 404
              ? '아직 등록된 미션이 없어.'
              : '미션을 불러오지 못했어.',
          )
        const data: Round = await res.json()
        const deadline = Date.now() + data.end - data.now
        setRound(data)
        function tick() {
          const ms = deadline - Date.now()
          if (ms <= 0) {
            void refresh()
            return
          }
          setLeft(Math.ceil(ms / 1000))
          timer = setTimeout(tick, Math.min(ms, 1000))
        }
        tick()
      } catch (error) {
        if (controller.signal.aborted) return
        setMessage(error instanceof Error ? error.message : '다시 시도해 줘.')
        timer = setTimeout(refresh, 30000)
      }
    }
    void refresh()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [])
  if (!round)
    return (
      <main className="grid min-h-svh place-items-center bg-blue-700 text-white">
        {message}
      </main>
    )
  const time = [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
  const color = colors[round.art]
  const split = round.title.indexOf(' ', round.title.indexOf(' ') + 1)
  return (
    <div
      className="min-h-svh flex flex-col px-[5vw] text-white"
      style={{
        background:
          'radial-gradient(ellipse at 77% 44%,#ffffff26,transparent 47%),' +
          color,
      }}
    >
      <header className="flex items-center justify-between py-5">
        <a href="/" className="text-3xl tracking-tighter font-black italic">
          missionjam
        </a>
        <div className="flex gap-4 text-sm">
          <a href="/archive">아카이브</a>
          <a href="/creator">내 프로필</a>
        </div>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center md:flex-row">
        <section className="md:w-1/2 text-center md:text-left">
          <div className="flex items-center justify-center gap-3 md:justify-start">
            <strong className="text-[clamp(34px,4vw,64px)] tabular-nums">
              {time}
            </strong>{' '}
            남았어
          </div>
          <h1 className="my-5 font-black text-[clamp(29px,4.35vw,82px)] tracking-[-.055em] leading-[1.16]">
            <span className="text-yellow-200">
              {split < 0 ? round.title : round.title.slice(0, split)}
            </span>
            <br />
            {split < 0 ? '' : round.title.slice(split + 1)}
          </h1>
          <p>한 라운드에 한 작품, 투표는 최대 세 작품까지.</p>
          <div className="mt-9 hidden md:block">
            <Actions color={color} />
          </div>
        </section>
        <img
          className="pilot w-[min(90%,40svh)] md:w-1/2"
          src={'/' + round.art + '.svg'}
          alt="미션잼 마스코트"
        />
        <div className="md:hidden">
          <Actions color={color} />
        </div>
      </main>
      <footer className="border-t border-white/30 py-6 flex flex-wrap justify-between gap-3 text-xs md:text-base">
        <span>한국 시간 · 예시 라운드</span>
        <div className="flex gap-4">
          {periods.map((p, i) => (
            <span
              key={p}
              className={round.slot === i ? 'text-yellow-200 font-bold' : ''}
            >
              {p}
            </span>
          ))}
        </div>
      </footer>
    </div>
  )
}
function Actions({ color }: { color: string }) {
  return (
    <div className="flex gap-5 items-center justify-center md:justify-start font-bold">
      <a
        style={{ color }}
        className="rounded-full bg-white px-6 py-4"
        href="/contest?submit=1"
      >
        미션 시작하기 ↗
      </a>
      <a href="/contest">출품작 보기</a>
    </div>
  )
}
