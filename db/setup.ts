import { readFile } from 'node:fs/promises'
import { connect } from '../lib/database'
import { roundAt, duration } from '../lib/round'

const remote = process.argv.includes('--remote')
if (remote && !process.env.DATABASE_URL) throw Error('DATABASE_URL required')
const db = await connect(remote ? process.env.DATABASE_URL : undefined)
try {
  await db.exec(await readFile('db/001.sql', 'utf8'))
  await db.exec(await readFile('db/002.sql', 'utf8'))
  await db.exec(await readFile('db/003.sql', 'utf8'))
  await db.exec(await readFile('db/004.sql', 'utf8'))
  await db.exec(await readFile('db/005.sql', 'utf8'))
  if (!remote) {
    const demo = [
      ['비행기가 주인공인 게임을 만들어봐!', 'plane'],
      ['빛나는 식물을 발견했어! 도감 한 장을 그려봐.', 'plant'],
      ['심야 라멘 한 그릇을 포스터로 만들어봐!', 'ramen'],
    ]
    const first = roundAt(Date.now()).start
    for (let i = 0; i < 21; i++) {
      const r = roundAt(first + duration * i)
      await db.query(
        'INSERT INTO rounds(starts_at,title,art) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
        [new Date(r.start).toISOString(), ...demo[r.slot]],
      )
    }
  }
  console.log(
    remote
      ? 'PostgreSQL schema ready'
      : 'Local database ready · 21 demo slots ensured',
  )
} finally {
  await db.close()
}
