import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { roundAt, duration } from '../lib/round'

test('KST boundaries and midnight', () => {
  const morning = Date.parse('2026-12-30T06:00:00+09:00')
  for (const i of [0, 1, 2]) {
    const start = morning + i * duration
    assert.deepEqual(roundAt(start), { start, end: start + duration, slot: i })
    assert.equal(roundAt(start - 1).slot, (i + 2) % 3)
  }
  assert.equal(
    roundAt(Date.parse('2026-12-31T02:00:00+09:00')).start,
    morning + 2 * duration,
  )
})
test('Postgres constraints and tied places', async () => {
  const db = new PGlite()
  try {
    await db.exec(await readFile('db/001.sql', 'utf8'))
    await db.exec(`
      INSERT INTO profiles SELECT n::text,'creator'||n FROM generate_series(1,5) n;
      INSERT INTO rounds VALUES ('2026-12-30 06:00+09','test','plane');
      INSERT INTO entries(round_start,creator,title,asset)
      SELECT starts_at,id,nickname,'image' FROM profiles CROSS JOIN rounds;
    `)
    await assert.rejects(
      db.exec(
        'INSERT INTO entries SELECT gen_random_uuid(),round_start,creator,title,asset,tools FROM entries LIMIT 1',
      ),
      { code: '23505' },
    )
    const vote = (voter: number, slot: number, creator: number) =>
      db.query(
        'INSERT INTO votes SELECT round_start,$1,$2,id,creator FROM entries WHERE creator=$3',
        [String(voter), slot, String(creator)],
      )
    await assert.rejects(vote(1, 1, 1), { code: '23514' })
    await vote(1, 1, 2)
    await assert.rejects(vote(1, 2, 2), { code: '23505' })
    await vote(1, 2, 3)
    await vote(1, 3, 4)
    await assert.rejects(vote(1, 4, 5), { code: '23514' })
    await assert.rejects(vote(1, 3, 5), { code: '23505' })
    await db.exec("DELETE FROM votes WHERE voter='1' AND slot=3")
    await vote(1, 3, 5)
    await vote(4, 1, 2)
    await vote(4, 2, 3)
    assert.deepEqual(
      (
        await db.query<{ place: number }>(
          'SELECT place FROM leaderboard ORDER BY place',
        )
      ).rows.map((r) => r.place),
      [1, 1, 3, 4, 4],
    )
  } finally {
    await db.close()
  }
})
