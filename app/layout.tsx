import './style.css'
export const metadata = { title: 'missionjam · 현재 미션' }
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}

import './contest.css'
