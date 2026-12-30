import { member, isAdmin } from '../../lib/access'
import { rows } from '../../lib/database'
import { Shell, stamp } from '../shared'
import { markRead, preferences, block, propose } from '../operations'
import { Send } from '../controls'

export default async function Inbox({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const me = await member()
  const { status } = await searchParams
  const [settings] = await rows<{ alerts: string[]; inbox_seen: Date | null }>(
    'select alerts,inbox_seen from profiles where id=$1',
    [me],
  )
  const blocked = await rows<{ target: string; nickname: string }>(
    'select b.target,p.nickname from blocks b join profiles p on p.id=b.target where b.owner_id=$1',
    [me],
  )
  const alerts = await rows<{
    kind: string
    at_time: Date
    body: string
    start: Date
  }>(
    `
 with notices as (
 select 'round' kind,starts_at at_time,'새 미션 · '||title body,starts_at start from rounds where starts_at<=now()
 union all
 select 'deadline',round_start+interval '450 minutes','마감 30분 전 · '||title,round_start from entries where creator=$1 and now()>=round_start+interval '450 minutes' and now()<round_start+interval '8 hours'
 union all
 select 'result',s.round_start+interval '8 hours',e.title||' · 최종 '||s.place||'위'||case when s.medal is null then '' else ' · 배지 획득' end,s.round_start
 from standings s join entries e on e.id=s.id where e.creator=$1
 union all
 select 'comment',c.posted_at,p.nickname||' · '||left(c.body,80),e.round_start
 from comments c join entries e on e.id=c.entry_id join profiles p on p.id=c.author left join comments parent on parent.id=c.parent
 where (e.creator=$1 or parent.author=$1) and c.author<>$1 and not exists(select 1 from blocks b where b.owner_id=$1 and b.target=c.author)
 )
 select n.* from notices n join profiles p on p.id=$1 where n.kind=any(p.alerts) order by at_time desc limit 50`,
    [me],
  )
  return (
    <Shell>
      <div className="flex justify-between items-center">
        <h1>알림함</h1>
        {isAdmin(me) && <a href="/admin">미션 운영 ↗</a>}
      </div>
      {status && (
        <p className="notice">
          {status === 'report'
            ? '신고를 접수했어. 같은 건은 한 번만 접수돼.'
            : status === 'settings'
              ? '알림 설정을 저장했어.'
              : '제안을 보냈어. 공개 전까지 운영자만 볼 수 있어.'}
        </p>
      )}
      <div className="ops mt-6">
        <section className="panel">
          <form action={markRead}>
            <button>모두 읽음</button>
          </form>
          <div className="schedule">
            {alerts.map((n, i) => (
              <a
                key={i}
                href={
                  new Date(n.start).getTime() + 28800000 > Date.now()
                    ? '/contest'
                    : '/archive?round=' + new Date(n.start).getTime()
                }
              >
                <small>
                  {!settings.inbox_seen || n.at_time > settings.inbox_seen
                    ? '● 새 알림　'
                    : ''}
                  {stamp(n.at_time)}
                </small>
                <br />
                {n.body}
              </a>
            ))}
          </div>
          {!alerts.length && <p>아직 알림이 없어.</p>}
        </section>
        <div>
          <form action={preferences} className="panel fields">
            <h2>사이트 알림 설정</h2>
            {Object.entries({
              round: '새 미션',
              deadline: '참여한 미션 마감 30분 전',
              result: '최종 순위와 수상',
              comment: '내 작품 댓글 · 답글',
            }).map(([k, t]) => (
              <label key={k}>
                <input
                  type="checkbox"
                  name="alert"
                  value={k}
                  defaultChecked={settings.alerts.includes(k)}
                />
                {t}
              </label>
            ))}
            <Send>설정 저장</Send>
          </form>
          <form className="panel fields mt-5" action={propose}>
            <h2>미션 제안</h2>
            <input
              placeholder="다음에 도전하고 싶은 주제"
              name="title"
              required
              minLength={3}
              maxLength={100}
            />
            <Send>운영자에게 제안</Send>
          </form>
        </div>
      </div>
      <section className="panel mt-6">
        <h2>대화 차단 목록</h2>
        <p>차단한 사람의 댓글과 채팅은 내 화면에서만 숨겨져.</p>
        {blocked.map((b) => (
          <form className="talk" key={b.target} action={block}>
            <input type="hidden" name="target" value={b.target} />
            <input type="hidden" name="undo" value="1" />
            {b.nickname}
            <button>차단 해제</button>
          </form>
        ))}
      </section>
    </Shell>
  )
}
