'use server'
import { isFormat } from '../lib/formats'
import { admin, member } from '../lib/access'
import { rows } from '../lib/database'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { roundAt } from '../lib/round'

const get = (f: FormData, k: string) => String(f.get(k) || '').trim()
const uuid = (s: string) =>
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s)
export async function schedule(f: FormData) {
  const id = await admin()
  const title = get(f, 'title'),
    art = get(f, 'art'),
    date = get(f, 'date'),
    hour = get(f, 'hour'),
    rev = get(f, 'revision'),
    proposal = get(f, 'proposal')
  const allowed = f.getAll('format').map(String).filter(isFormat)
  const start = Date.parse(date + 'T' + hour + ':00:00+09:00')
  if (
    !allowed.length ||
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !Number.isFinite(start) ||
    start <= Date.now() ||
    roundAt(start).start !== start ||
    !['plane', 'plant', 'ramen'].includes(art) ||
    title.length < 3 ||
    title.length > 100 ||
    !/^(-1|\d+)$/.test(rev) ||
    (proposal && !uuid(proposal))
  )
    redirect('/admin?status=invalid')
  let result
  try {
    result = await rows(
      `with saved as (
    insert into rounds(starts_at,title,art,revision,suggestion_id,formats)
    select $1::timestamptz,$2,$3,1,nullif($5,'')::uuid,array(select jsonb_array_elements_text($7::jsonb))
    where $1::timestamptz>clock_timestamp()
      and ($4::int=-1 or exists(select 1 from rounds where starts_at=$1 and revision=$4::int))
    on conflict(starts_at) do update set title=excluded.title,art=excluded.art,
      formats=excluded.formats,revision=rounds.revision+1,suggestion_id=excluded.suggestion_id
      where rounds.revision=$4::int and rounds.starts_at>clock_timestamp()
    returning starts_at,title,art,formats
   ) insert into schedule_log(editor,starts_at,title,art,formats) select $6,starts_at,title,art,formats from saved returning id`,
      [
        new Date(start).toISOString(),
        title,
        art,
        rev,
        proposal,
        id,
        JSON.stringify(allowed),
      ],
    )
  } catch {
    redirect('/admin?status=conflict')
  }
  redirect(result.length ? '/admin?status=saved' : '/admin?status=conflict')
}
export async function propose(f: FormData) {
  const id = await member(),
    title = get(f, 'title')
  if (title.length < 3 || title.length > 100) return
  await rows('insert into suggestions(author,title) values($1,$2)', [id, title])
  redirect('/inbox?status=received')
}
export async function report(f: FormData) {
  const id = await member(),
    kind = get(f, 'kind'),
    target = get(f, 'target'),
    reason = get(f, 'reason')
  if (!uuid(target) || !reason || reason.length > 500) return
  const source =
    kind === 'entry'
      ? "select id,creator author,title||' · '||description body from entries"
      : kind === 'comment'
        ? 'select id,author,body from comments'
        : kind === 'chat'
          ? 'select id,author,body from chat'
          : null
  if (!source) return
  await rows(
    `insert into reports(reporter,kind,target,reason,snapshot)
 select $1,$2,id,$4,body from (${source}) content where id=$3 and author<>$1 on conflict do nothing`,
    [id, kind, target, reason],
  )
  redirect('/inbox?status=report')
}
export async function review(f: FormData) {
  const id = await admin(),
    target = get(f, 'id'),
    note = get(f, 'decision')
  if (!uuid(target) || !note || note.length > 300) return
  await rows(
    'update reports set reviewer=$1,decision=$2,reviewed_at=now() where id=$3 and reviewer is null',
    [id, note, target],
  )
  revalidatePath('/admin')
}
export async function block(f: FormData) {
  const id = await member(),
    target = get(f, 'target')
  if (id === target) return
  await rows(
    f.has('undo')
      ? 'delete from blocks where owner_id=$1 and target=$2'
      : 'insert into blocks select $1,id from profiles where id=$2 on conflict do nothing',
    [id, target],
  )
  revalidatePath('/', 'layout')
}
export async function preferences(f: FormData) {
  const id = await member()
  const alerts = f
    .getAll('alert')
    .map(String)
    .filter((t) => ['round', 'deadline', 'result', 'comment'].includes(t))
  await rows(
    'update profiles set alerts=array(select jsonb_array_elements_text($2::jsonb)) where id=$1',
    [id, JSON.stringify(alerts)],
  )
  redirect('/inbox?status=settings')
}
export async function markRead() {
  const id = await member()
  await rows('update profiles set inbox_seen=now() where id=$1', [id])
  revalidatePath('/inbox')
}
