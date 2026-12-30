import { viewer } from '../lib/auth'
import { Flag } from './report'
import { rows } from '../lib/database'
import { post } from './actions'
import { Send } from './controls'

type Message = {
  id: string
  body: string
  nickname: string
  author: string
  parent: string | null
}
export async function Discussion({
  entry,
  start,
  readOnly,
  member,
}: {
  entry?: string
  start: number
  readOnly?: boolean
  member: boolean
}) {
  const me = await viewer()
  const messages = entry
    ? await rows<Message>(
        'select c.*,p.nickname from comments c join profiles p on p.id=c.author where entry_id=$1 and not exists(select 1 from blocks b where b.owner_id=$2 and b.target=c.author) order by posted_at',
        [entry, me || ''],
      )
    : await rows<Message>(
        'select c.*,p.nickname from chat c join profiles p on p.id=c.author where round_start=$1 and not exists(select 1 from blocks b where b.owner_id=$2 and b.target=c.author) order by posted_at desc limit 100',
        [new Date(start).toISOString(), me || ''],
      )
  function form(parent?: string) {
    return (
      <form className="talk" action={post}>
        <input type="hidden" name="start" value={start} />
        <input type="hidden" name="entry" value={entry || ''} />
        <input type="hidden" name="parent" value={parent || ''} />
        <input
          name="body"
          aria-label={parent ? '답글' : entry ? '댓글' : '채팅'}
          placeholder={
            entry ? '작품에 대한 생각을 남겨 봐' : '이번 미션은 어때?'
          }
          required
          maxLength={entry ? 500 : 250}
        />
        <Send>등록</Send>
      </form>
    )
  }
  function line(m: Message) {
    return (
      <div key={m.id} className="py-2">
        <a href={'/creator?id=' + encodeURIComponent(m.author)}>{m.nickname}</a>
        　{m.body}
        {member && m.author !== me && (
          <Flag id={m.id} kind={entry ? 'comment' : 'chat'} />
        )}
      </div>
    )
  }
  return (
    <details className="discussion">
      <summary>
        {entry ? '댓글' : '라운드 채팅'} {messages.length}
        {readOnly ? ' · 읽기 전용' : ''}
      </summary>
      {!readOnly &&
        (member ? form() : <a href="/creator">로그인하고 참여하기</a>)}
      <div className="messages">
        {messages
          .filter((m) => !m.parent)
          .map((m) => (
            <div key={m.id}>
              {line(m)}
              {entry && (
                <div className="ml-4 border-l border-slate-200 pl-3">
                  {messages.filter((r) => r.parent === m.id).map(line)}
                  {member && (
                    <details>
                      <summary>답글 쓰기</summary>
                      {form(m.id)}
                    </details>
                  )}
                </div>
              )}
            </div>
          ))}
      </div>
    </details>
  )
}
