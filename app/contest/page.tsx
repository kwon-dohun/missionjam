import { Media } from '../media'
import type { Format } from '../../lib/formats'
import { Discussion } from '../discussion'
import { viewer } from '../../lib/auth'
import { rows } from '../../lib/database'
import { roundAt } from '../../lib/round'
import { submit } from '../actions'
import { Refresh, Send } from '../controls'
import { Shell, Gallery, entries } from '../shared'
import { redirect } from 'next/navigation'

export default async function Contest({
  searchParams,
}: {
  searchParams: Promise<{ submit?: string; error?: string; sort?: string }>
}) {
  const q = await searchParams,
    me = await viewer(),
    r = roundAt(Date.now()),
    date = new Date(r.start).toISOString()
  const [round] = await rows<{
    title: string
    activity: string
    formats: Format[]
  }>('select title,formats,activity::text from rounds where starts_at=$1', [
    date,
  ])
  if (!round) return <Shell>등록된 미션이 없어.</Shell>
  const ready =
    me && (await rows('select id from profiles where id=$1', [me])).length
  if (q.submit && !ready) redirect('/creator?next=submit')
  const items = await entries(me || '', 'current', date)
  if (q.sort === 'latest')
    items.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    )
  const mine = items.find((a) => a.creator === me)
  const choices = [
    'Claude',
    'GPT',
    'Gemini',
    'Codex',
    'Cursor',
    'Midjourney',
    '직접 제작',
  ]
  return (
    <Shell>
      <div className="banner">
        <div>
          <small>
            현재 미션　·　
            <Refresh
              end={r.end}
              activity={q.submit ? undefined : round.activity}
            />
          </small>
          <h1>{round.title}</h1>
        </div>
        <a
          className="primary"
          href={q.submit ? '/contest' : '/contest?submit=1'}
        >
          {q.submit ? '목록으로' : mine ? '내 작품 수정' : '작품 제출하기 ↗'}
        </a>
      </div>
      {q.error && (
        <p role="alert">
          {q.error === 'vote'
            ? '다른 사람의 작품에 한 표씩, 최대 세 작품까지 투표할 수 있어.'
            : q.error === 'link'
              ? '작품 URL과 GitHub 저장소 주소를 확인해 줘.'
              : q.error === 'image'
                ? '4MB 이하의 JPG, PNG, WebP를 올려 줘.'
                : '라운드와 입력 내용을 확인해 줘.'}
        </p>
      )}
      {q.submit ? (
        <form action={submit} className="panel fields max-w-2xl mx-auto">
          <h2>
            {mine ? '작품 수정 · 기존 투표 유지' : '이번 라운드에 작품 제출'}
          </h2>
          <input type="hidden" name="start" value={r.start} />
          <input type="hidden" name="edit" value={mine?.id || ''} />
          <Media
            allowed={round.formats}
            current={mine?.format}
            url={mine?.asset}
            source={mine?.source_url}
          />
          <label>
            작품명 *
            <input
              name="title"
              defaultValue={mine?.title}
              required
              maxLength={60}
            />
          </label>
          <label>
            소개 한 줄 *
            <input
              name="description"
              defaultValue={mine?.description}
              required
              maxLength={140}
            />
          </label>
          <fieldset>
            <legend>제작 도구 · 선택 사항</legend>
            <div className="choices">
              {choices.map((t) => (
                <label key={t}>
                  <input
                    type="checkbox"
                    name="ai"
                    value={t}
                    defaultChecked={mine?.tools.includes(t)}
                  />
                  {t}
                </label>
              ))}
            </div>
            <input
              name="tools"
              placeholder="기타 도구는 쉼표로 구분"
              defaultValue={mine?.tools
                .filter((t) => !choices.includes(t))
                .join(', ')}
            />
          </fieldset>
          <label>
            프롬프트 · 선택 사항
            <textarea
              name="prompt"
              defaultValue={mine?.prompt}
              maxLength={2500}
            />
          </label>
          <label>
            <input
              type="checkbox"
              name="publish"
              defaultChecked={mine?.publish_prompt}
            />{' '}
            프롬프트 공개
          </label>
          <Send>{mine ? '수정 저장' : '바로 출품하기'}</Send>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap justify-between my-6 gap-3">
            <h2>출품작 {items.length}</h2>
            <div>
              <a href="/contest" aria-current={!q.sort}>
                인기순
              </a>
              　
              <a href="/contest?sort=latest" aria-current={q.sort === 'latest'}>
                최신순
              </a>
            </div>
            {ready ? (
              <span>투표 {items.filter((a) => a.liked).length} / 3 사용</span>
            ) : (
              <a href="/creator?next=vote">로그인하고 투표하기 ↗</a>
            )}
          </div>
          <Discussion start={r.start} member={!!ready} />
          <Gallery items={items} me={ready ? me : undefined} start={r.start} />
        </>
      )}
    </Shell>
  )
}
