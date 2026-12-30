'use server'
import { isFormat, normalizeLink } from '../lib/formats'
import sharp from 'sharp'
import { viewer } from '../lib/auth'
import { rows } from '../lib/database'
import { roundAt } from '../lib/round'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

const field = (form: FormData, key: string, max = 120) =>
  String(form.get(key) ?? '')
    .trim()
    .slice(0, max)
async function image(form: FormData, size: number) {
  const file = form.get('image')
  if (!(file instanceof File) || !file.size) return ''
  if (file.size > 4000000) throw Error()
  const input = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 20000000,
  })
  if (!['png', 'jpeg', 'webp'].includes((await input.metadata()).format))
    throw Error()
  const bytes = await input
    .rotate()
    .resize(size, size, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer()
  return 'data:image/webp;base64,' + bytes.toString('base64')
}
async function identity() {
  const id = await viewer()
  if (!id) redirect('/creator')
  return id
}
function current(form: FormData) {
  const start = roundAt(Date.now()).start
  if (String(start) !== field(form, 'start')) redirect('/contest?error=closed')
  return new Date(start).toISOString()
}
export async function profile(form: FormData) {
  const id = await identity(),
    nickname = field(form, 'nickname', 40),
    github = field(form, 'github', 50)
  if (!nickname || (github && !/^[a-z0-9-]{1,39}$/i.test(github)))
    redirect('/creator?error=profile')
  const photo = await image(form, 240).catch(() =>
    redirect('/creator?error=image'),
  )
  await rows(
    `insert into profiles(id,nickname,bio,github,favorites,photo)
    values($1,$2,$3,$4,$5,nullif($6,''))
    on conflict(id) do update set nickname=excluded.nickname,bio=excluded.bio,github=excluded.github,
    favorites=excluded.favorites,photo=coalesce(excluded.photo,profiles.photo)`,
    [
      id,
      nickname,
      field(form, 'bio', 240),
      github,
      field(form, 'favorites'),
      photo,
    ],
  )
  redirect(field(form, 'next') === 'submit' ? '/contest?submit=1' : '/creator')
}
export async function submit(form: FormData) {
  const id = await identity(),
    start = current(form),
    title = field(form, 'title', 60),
    description = field(form, 'description', 140)
  const format = field(form, 'format')
  if (!isFormat(format)) redirect('/contest?error=fields')
  const rawSource = field(form, 'source', 1601),
    source = normalizeLink(rawSource, 'source')
  const link =
    format === 'image' ? '' : normalizeLink(field(form, 'link', 1601), format)
  if ((rawSource && !source) || (format !== 'image' && !link))
    redirect('/contest?submit=1&error=link')
  const photo =
    link ||
    (await image(form, 1400).catch(() =>
      redirect('/contest?submit=1&error=image'),
    ))
  const tools = Array.from(
    new Set(
      [...form.getAll('ai').map(String), ...field(form, 'tools').split(',')]
        .map((t) => t.trim().slice(0, 40))
        .filter(Boolean),
    ),
  ).slice(0, 16)
  const edit = field(form, 'edit')
  if (!title || !description || (!photo && !edit))
    redirect('/contest?submit=1&error=fields')
  const args = [
    start,
    id,
    title,
    description,
    photo,
    JSON.stringify(tools),
    field(form, 'prompt', 2500),
    String(form.has('publish')),
    format,
    source,
  ]
  try {
    const saved = await rows(
      edit
        ? `update entries set title=$3,description=$4,asset=coalesce(nullif($5,''),asset),
       tools=array(select jsonb_array_elements_text($6::jsonb)), prompt=$7,publish_prompt=$8,format=$9,source_url=$10,updated_at=now()
       where round_start=$1 and creator=$2 and id=$11 returning id`
        : `insert into entries(round_start,creator,title,description,asset,tools,prompt,publish_prompt,format,source_url)
       values($1,$2,$3,$4,$5,array(select jsonb_array_elements_text($6::jsonb)),$7,$8,$9,$10) returning id`,
      edit ? [...args, edit] : args,
    )
    if (!saved.length) throw Error()
  } catch {
    redirect('/contest?error=conflict')
  }
  redirect('/contest')
}
export async function vote(form: FormData) {
  const id = await identity(),
    start = current(form),
    entry = field(form, 'entry')
  try {
    const ok = await rows(
      form.has('cancel')
        ? 'delete from votes where round_start=$1 and voter=$2 and entry_id=$3 returning slot'
        : `insert into votes(round_start,voter,entry_id,creator,slot)
      select e.round_start,$2,e.id,e.creator,n
      from entries e cross join generate_series(1,3) n
      where e.round_start=$1 and e.id=$3 and e.creator<>$2
      and not exists (select 1 from votes v where v.voter=$2 and v.round_start=e.round_start and v.slot=n)
      order by n limit 1 returning slot`,
      [start, id, entry],
    )
    if (!ok.length) throw Error()
  } catch {
    redirect('/contest?error=vote')
  }
  revalidatePath('/contest')
}

export async function post(form: FormData) {
  const id = await identity()
  const entry = field(form, 'entry'),
    parent = field(form, 'parent')
  const body = field(form, 'body', entry ? 500 : 250)
  if (!body) return
  if (entry) {
    await rows(
      `insert into comments(entry_id,parent,author,body)
    select e.id,nullif($2,'')::uuid,$3,$4 from entries e
    where e.id=$1 and (nullif($2,'') is null or exists(
      select 1 from comments c where c.entry_id=e.id and c.id=nullif($2,'')::uuid and c.parent is null
    ))`,
      [entry, parent, id, body],
    )
  } else {
    const start = current(form)
    await rows('insert into chat(round_start,author,body) values($1,$2,$3)', [
      start,
      id,
      body,
    ])
  }
  revalidatePath('/', 'layout')
}
export async function bookmark(form: FormData) {
  const id = await identity()
  await rows(
    `with removed as (
    delete from bookmarks where owner_id=$1 and entry_id=$2 returning entry_id
   ) insert into bookmarks(owner_id,entry_id)
   select $1,id from entries where id=$2 and not exists(select 1 from removed)
   on conflict do nothing`,
    [id, field(form, 'entry')],
  )
  revalidatePath('/', 'layout')
}
