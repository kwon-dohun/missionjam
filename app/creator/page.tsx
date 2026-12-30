import { block } from '../operations'
import { enabled, local, viewer } from '../../lib/auth'
import { rows } from '../../lib/database'
import { profile } from '../actions'
import { Login, Logout, Upload, Send } from '../controls'
import { Shell, Gallery, Profile, entries } from '../shared'
export default async function Creator({
  searchParams,
}: {
  searchParams: Promise<{
    id?: string
    next?: string
    error?: string
    tab?: string
  }>
}) {
  const q = await searchParams,
    me = await viewer(),
    id = q.id || me
  const next = q.next === 'submit' ? 'submit' : q.next === 'vote' ? 'vote' : ''
  if (!id)
    return (
      <Shell>
        <Login enabled={enabled} local={local} next={'/creator?next=' + next} />
      </Shell>
    )
  const [p] = await rows<Profile>('select * from profiles where id=$1', [id])
  const mine = id === me
  if (!p && !mine) return <Shell>등록되지 않은 창작자야.</Shell>
  const muted =
    me &&
    !mine &&
    (
      await rows('select 1 from blocks where owner_id=$1 and target=$2', [
        me,
        id,
      ])
    ).length > 0
  const items = await entries(me || '', 'profile', id),
    wins = items.filter((a) => a.medal)
  const saved =
    mine && q.tab === 'saved' ? await entries(id, 'saved', id) : null
  const link = '/creator?id=' + encodeURIComponent(id)
  return (
    <Shell>
      {mine && (
        <div className="flex justify-between mb-4">
          <a href={next === 'submit' ? '/contest?submit=1' : '/contest'}>
            출품작으로 →
          </a>
          <a href="/inbox">알림 및 설정</a>
          <Logout />
        </div>
      )}
      {me && !mine && (
        <form action={block} className="mb-4">
          <input type="hidden" name="target" value={id} />
          {muted && <input type="hidden" name="undo" value="1" />}
          <button>{muted ? '차단 해제' : '이 사용자의 대화 차단'}</button>
        </form>
      )}
      {p && (
        <div className="identity">
          <div className="flex items-center gap-5">
            {p.photo ? (
              <img
                src={p.photo}
                alt=""
                className="size-20 object-cover rounded-full"
              />
            ) : (
              <b className="initial">{p.nickname[0]}</b>
            )}
            <div>
              <h1>{p.nickname}</h1>
              <p>{p.bio}</p>
              <small>{p.favorites}</small>
              {p.github && (
                <a className="block" href={'https://github.com/' + p.github}>
                  GitHub ↗
                </a>
              )}
            </div>
          </div>
          <div>
            출품 {items.length}　수상 {wins.length}　우승{' '}
            {wins.filter((a) => a.medal === 1).length}　♥{' '}
            {items.reduce((v, a) => v + a.votes, 0)}
          </div>
        </div>
      )}
      {mine && (
        <details open={!p || !!q.error} className="panel my-6">
          <summary>{p ? '프로필 수정' : '닉네임을 정해 줘'}</summary>
          {q.error && (
            <p role="alert">닉네임, GitHub 아이디와 이미지 형식을 확인해 줘.</p>
          )}
          <form className="fields" action={profile}>
            <input type="hidden" name="next" value={next} />
            <label>
              닉네임 *
              <input
                required
                name="nickname"
                defaultValue={p?.nickname}
                maxLength={40}
              />
            </label>
            <Upload />
            <label>
              자기소개
              <textarea name="bio" defaultValue={p?.bio} maxLength={240} />
            </label>
            <label>
              공개할 GitHub 아이디
              <input name="github" defaultValue={p?.github} />
            </label>
            <label>
              주로 쓰는 AI
              <input
                name="favorites"
                defaultValue={p?.favorites}
                placeholder="Claude, GPT"
              />
            </label>
            <Send>프로필 저장</Send>
          </form>
        </details>
      )}
      {p && (
        <>
          <div className="flex gap-5 my-7">
            <a href={link}>전체 출품작 {items.length}</a>
            <a href={link + '&tab=wins'}>수상 기록 {wins.length}</a>
            {mine && <a href="/creator?tab=saved">내 보관함</a>}
          </div>
          <Gallery items={saved ?? (q.tab === 'wins' ? wins : items)} me={me} />
        </>
      )}
    </Shell>
  )
}
