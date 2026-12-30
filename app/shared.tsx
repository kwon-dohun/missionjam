import type { Format } from '../lib/formats'
import { Flag } from './report'
import { Discussion } from './discussion'
import { bookmark } from './actions'
import { rows } from '../lib/database'
import { vote } from './actions'
import { Send } from './controls'

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      <nav>
        <a href="/" className="brand">
          missionjam
        </a>
        <a href="/contest">출품작</a>
        <a href="/archive">아카이브</a>
        <a href="/inbox">알림</a>
        <a href="/creator">내 프로필</a>
      </nav>
      <main>{children}</main>
    </div>
  )
}
export type Profile = {
  id: string
  nickname: string
  bio: string
  github: string
  favorites: string
  photo: string
}
type Work = {
  id: string
  title: string
  creator: string
  nickname: string
  asset: string
  format: Format
  source_url: string
  description: string
  tools: string[]
  prompt: string
  publish_prompt: boolean
  place: number
  votes: number
  saved: boolean
  liked: boolean
  medal: number | null
  participants: number | null
  history: { time: string; title: string }[]
  created_at: Date
  round_start: Date
  topic: string
}
export const stamp = (d: Date | string) =>
  new Date(new Date(d).getTime() + 32400000)
    .toISOString()
    .slice(0, 16)
    .replace('T', ' ')
export async function entries(
  id: string,
  filter: 'current' | 'profile' | 'top' | 'saved',
  key: string,
) {
  const where =
    filter === 'saved'
      ? 'exists(select 1 from bookmarks b where b.owner_id=$2 and b.entry_id=e.id)'
      : filter === 'profile'
        ? 'e.creator=$2'
        : filter === 'top'
          ? 'e.round_start=$2 and s.place<=10'
          : 'e.round_start=$2'
  return rows<Work>(
    `select e.id,e.created_at,e.round_start,e.creator,e.title,e.description,e.format,e.source_url,case when e.format='image' then '/api/art?id='||e.id||'&v='||extract(epoch from e.updated_at) else e.asset end asset,e.tools,e.publish_prompt,
  case when e.publish_prompt or e.creator=$1 then e.prompt else '' end prompt,
  exists(select 1 from bookmarks b where b.owner_id=$1 and b.entry_id=e.id) saved,r.title topic,p.nickname,l.votes,l.place,s.medal,s.participants,
  exists(select 1 from votes v where v.round_start=e.round_start and v.voter=$1 and v.entry_id=e.id) liked,
  (select json_agg(json_build_object('time',modified_at,'title',title) order by modified_at desc) from revisions where entry_id=e.id) history
  from entries e join rounds r on e.round_start=r.starts_at join profiles p on p.id=e.creator
  join leaderboard l on l.id=e.id left join standings s on s.id=e.id
  where e.round_start<=now() and ${where} order by e.round_start desc,l.place,e.created_at`,
    [id, key],
  )
}
export function Gallery({
  items,
  me,
  start,
}: {
  items: Work[]
  me?: string
  start?: number
}) {
  if (!items.length)
    return <p className="panel text-center">아직 출품작이 없어.</p>
  return (
    <div className="cards">
      {items.map((a) => (
        <article key={a.id}>
          {a.format === 'image' ? (
            <details className="artwork">
              <summary>
                <img loading="lazy" src={a.asset} alt={a.title} />
                <b>
                  {a.place}위
                  {a.participants ? ' / ' + a.participants + '개 작품' : ''}
                </b>
              </summary>
              <p>이미지를 누르면 다시 접혀.</p>
            </details>
          ) : (
            <a
              className="outbound"
              href={a.asset}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
            >
              <b>{a.place}위</b>
              <strong>
                {a.format === 'video'
                  ? '▶ YouTube에서 보기'
                  : '외부 작품 열기 ↗'}
              </strong>
              <small>{new URL(a.asset).hostname}</small>
            </a>
          )}
          <div className="p-5">
            {a.source_url && (
              <a
                href={a.source_url}
                target="_blank"
                rel="noreferrer nofollow ugc"
              >
                GitHub 소스 ↗
              </a>
            )}
            <div className="flex items-center justify-between gap-2">
              <h2>{a.title}</h2>
              <b className="shrink-0">♥ {a.votes}</b>
            </div>
            <a href={'/creator?id=' + encodeURIComponent(a.creator)}>
              {a.nickname}
            </a>
            <p>{a.description}</p>
            <small>{a.tools.join(' + ')}</small>
            {a.medal && (
              <p>🏅 {['', '골드', '실버', '브론즈'][a.medal]} 배지</p>
            )}
            {a.publish_prompt && a.prompt && (
              <details>
                <summary>공개 프롬프트</summary>
                <p>{a.prompt}</p>
              </details>
            )}
            {a.history?.length > 1 && (
              <details>
                <summary>수정 이력</summary>
                {a.history.map((r, i) => (
                  <p key={i}>
                    {stamp(r.time)} · {r.title}
                  </p>
                ))}
              </details>
            )}
            {start ? (
              <div className="mt-4">
                {me === a.creator ? (
                  <a href="/contest?submit=1">작품 수정 ↗</a>
                ) : me ? (
                  <form action={vote}>
                    <input type="hidden" name="start" value={start} />
                    <input type="hidden" name="entry" value={a.id} />
                    {a.liked && <input type="hidden" name="cancel" value="1" />}
                    <Send>{a.liked ? '♥ 투표 취소' : '♡ 투표하기'}</Send>
                  </form>
                ) : (
                  <a href="/creator?next=vote">로그인하고 투표하기</a>
                )}
              </div>
            ) : (
              <p>
                <a
                  href={
                    a.participants
                      ? '/archive?round=' + new Date(a.round_start).getTime()
                      : '/contest'
                  }
                >
                  {stamp(a.round_start)} · {a.topic} ↗
                </a>
              </p>
            )}
            {me && (
              <form action={bookmark} className="mt-3">
                <input type="hidden" name="entry" value={a.id} />
                <button>{a.saved ? '✓ 보관 취소' : '＋ 보관함에 저장'}</button>
              </form>
            )}
            {me && me !== a.creator && <Flag kind="entry" id={a.id} />}
            <Discussion
              entry={a.id}
              member={!!me}
              start={new Date(a.round_start).getTime()}
            />
          </div>
        </article>
      ))}
    </div>
  )
}
