import { formats } from '../../lib/formats'
import { admin } from '../../lib/access'
import { rows } from '../../lib/database'
import { Shell, stamp } from '../shared'
import { schedule, review } from '../operations'
import { Send } from '../controls'

type Slot = {
  starts_at: Date
  title: string
  art: string
  formats: string[]
  revision: number
  suggestion_id: string | null
}
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ slot?: string; status?: string; idea?: string }>
}) {
  await admin()
  const { slot, status, idea } = await searchParams
  const planned = await rows<Slot>(
    'select starts_at,title,art,formats,revision,suggestion_id from rounds where starts_at>now() order by starts_at limit 90',
  )
  const ideas = await rows<{
    id: string
    title: string
    nickname: string
  }>(`select s.id,s.title,p.nickname from suggestions s join profiles p on p.id=s.author
 where not exists(select 1 from rounds r where r.suggestion_id=s.id) order by s.created_at desc limit 50`)
  const reports = await rows<{
    id: string
    kind: string
    snapshot: string
    reason: string
    reported_at: Date
    decision: string
    target: string
    format: string
    asset: string
  }>(
    `select r.*,e.format,e.asset from reports r left join entries e on r.kind='entry' and e.id=r.target order by r.reviewed_at nulls first,r.reported_at desc limit 50`,
  )
  const current = planned.find(
    (r) => String(new Date(r.starts_at).getTime()) === slot,
  )
  const proposed = ideas.find((a) => a.id === idea)
  const when = current ? stamp(current.starts_at) : ''
  return (
    <Shell>
      <h1>미션 운영</h1>
      <p className="my-4">한국 시간 기준 · 시작한 라운드는 수정할 수 없어.</p>
      {status && (
        <p className="notice">
          {status === 'saved'
            ? '예약을 저장했어.'
            : status === 'conflict'
              ? '이미 예약됐거나 변경된 슬롯이야. 예약 목록에서 다시 선택해 줘.'
              : '미션과 시작 시각을 확인해 줘.'}
        </p>
      )}
      <div className="ops">
        <section className="panel">
          <h2>{current ? '예약 수정' : '새 미션 예약'}</h2>
          <form
            key={(when || 'new') + idea}
            action={schedule}
            className="fields"
          >
            <input
              type="hidden"
              name="revision"
              value={current?.revision ?? -1}
            />
            <input
              type="hidden"
              name="proposal"
              value={proposed?.id || current?.suggestion_id || ''}
            />
            <label>
              시작일
              <input
                type="date"
                name="date"
                readOnly={!!current}
                required
                defaultValue={when.slice(0, 10)}
              />
            </label>
            <label>
              라운드
              {current ? (
                <input name="hour" readOnly value={when.slice(11, 13)} />
              ) : (
                <select name="hour">
                  <option value="06">오전 06시</option>
                  <option value="14">오후 14시</option>
                  <option value="22">심야 22시</option>
                </select>
              )}
            </label>
            <label>
              미션 문장
              <input
                name="title"
                defaultValue={proposed?.title || current?.title}
                minLength={3}
                maxLength={100}
                required
              />
            </label>
            <div className="artSelect">
              {['plane', 'plant', 'ramen'].map((art, i) => (
                <label key={art}>
                  <img src={'/' + art + '.svg'} alt="" />
                  <input
                    type="radio"
                    name="art"
                    value={art}
                    defaultChecked={art === (current?.art || 'plane')}
                  />
                  {['비행기', '식물', '라멘'][i]}
                </label>
              ))}
            </div>
            <fieldset>
              <legend>허용 형식 · 하나 이상</legend>
              <div className="choices">
                {Object.entries(formats).map(([k, t]) => (
                  <label key={k}>
                    <input
                      type="checkbox"
                      name="format"
                      value={k}
                      defaultChecked={
                        current ? current.formats.includes(k) : true
                      }
                    />
                    {t}
                  </label>
                ))}
              </div>
            </fieldset>
            <Send>{current ? '예약 수정 저장' : '예약하기'}</Send>
            {current && <a href="/admin">새 예약으로 돌아가기</a>}
          </form>
        </section>
        <section className="panel">
          <h2>공개 예정 · {planned.length}</h2>
          <div className="schedule">
            {planned.map((s) => (
              <a
                key={String(s.starts_at)}
                href={
                  '/admin?slot=' +
                  new Date(s.starts_at).getTime() +
                  (proposed ? '&idea=' + proposed.id : '')
                }
              >
                <small>
                  {stamp(s.starts_at)} {s.revision ? '· 편집됨' : ''}
                </small>
                <br />
                {s.title}
              </a>
            ))}
          </div>
        </section>
      </div>
      <section className="panel my-6">
        <h2>제안함 · {ideas.length}</h2>
        {ideas.map((a) => (
          <p key={a.id}>
            {a.nickname}　<a href={'/admin?idea=' + a.id}>{a.title} ↗</a>
          </p>
        ))}
      </section>
      <section className="panel">
        <h2>신고 검토</h2>
        <p>검토 메모는 운영자만 볼 수 있어. 신고로 순위가 바뀌지 않아.</p>
        {reports.map((r) => (
          <details key={r.id}>
            <summary>
              {r.decision ? '검토 완료' : '대기'} · {stamp(r.reported_at)} ·{' '}
              {r.kind}
            </summary>
            <p>{r.snapshot}</p>
            {r.asset && r.format !== 'image' && <p>{r.asset}</p>}{' '}
            {r.asset && r.format === 'image' && (
              <img className="max-h-48" src={r.asset} alt="신고 대상" />
            )}
            <p>신고 사유 · {r.reason}</p>
            {r.decision ? (
              <p>{r.decision}</p>
            ) : (
              <form className="talk" action={review}>
                <input type="hidden" name="id" value={r.id} />
                <input
                  name="decision"
                  required
                  maxLength={300}
                  placeholder="검토 메모"
                />
                <Send>검토 완료</Send>
              </form>
            )}
          </details>
        ))}
      </section>
    </Shell>
  )
}
