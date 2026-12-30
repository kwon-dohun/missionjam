import { Discussion } from '../discussion'
import { viewer } from '../../lib/auth'
import { rows } from '../../lib/database'
import { Shell, Gallery, entries, stamp } from '../shared'
export const dynamic = 'force-dynamic'
export default async function Archive({
  searchParams,
}: {
  searchParams: Promise<{ round?: string; q?: string; date?: string }>
}) {
  const { round, q = '', date = '' } = await searchParams
  if (round && Number.isFinite(new Date(Number(round)).getTime())) {
    const key = new Date(Number(round)).toISOString()
    const me = await viewer()
    const items = await entries(me || '', 'top', key)
    return (
      <Shell>
        <a href="/archive">← 아카이브</a>
        <h1 className="my-6">{items[0]?.topic} · 최종 TOP 10</h1>
        {Number(round) + 28800000 <= Date.now() && (
          <Discussion start={Number(round)} member={false} readOnly />
        )}
        <Gallery items={items} me={me} />
      </Shell>
    )
  }
  const rounds = await rows<{ title: string; starts_at: Date; total: number }>(
    `select r.title,r.starts_at,count(e.id)::int total from rounds r
 left join entries e on e.round_start=r.starts_at
 where r.starts_at+interval '8 hours'<=now()
 and ($2='' or to_char(r.starts_at at time zone 'Asia/Seoul','YYYY-MM-DD')=$2)
 and (r.title ilike '%'||$1||'%' or exists(select 1 from entries x where x.round_start=r.starts_at and x.title ilike '%'||$1||'%'))
 group by r.starts_at order by r.starts_at desc limit 60`,
    [q, date],
  )
  const people = await rows<{ id: string; nickname: string }>(
    "select id,nickname from profiles where nickname ilike '%'||$1||'%' order by nickname limit 40",
    [q],
  )
  return (
    <Shell>
      <h1>아카이브</h1>
      <form className="search">
        <input name="q" placeholder="미션, 작품, 닉네임" defaultValue={q} />
        <input type="date" name="date" defaultValue={date} />
        <button className="primary">검색</button>
      </form>
      <h2>창작자</h2>
      <div className="flex flex-wrap gap-4 my-6">
        {people.map((p) => (
          <a key={p.id} href={'/creator?id=' + encodeURIComponent(p.id)}>
            {p.nickname} ↗
          </a>
        ))}
        {!people.length && '아직 검색 결과가 없어.'}
      </div>
      <h2>지난 라운드</h2>
      {rounds.map((r) => (
        <a
          className="panel block my-4"
          key={String(r.starts_at)}
          href={'/archive?round=' + new Date(r.starts_at).getTime()}
        >
          {stamp(r.starts_at)}　{r.title} · {r.total}개 →
        </a>
      ))}
      {!rounds.length && <p className="my-5">조건에 맞는 종료 기록이 없어.</p>}
      <a href="/prototype.html#archive">이전 목업의 예시 기록 보기 ↗</a>
    </Shell>
  )
}
