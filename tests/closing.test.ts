import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('closed rounds: medals, ties, frozen votes, entries and chat', async () => {
  const db = new PGlite()
  try {
    await db.exec(await readFile('db/001.sql', 'utf8'))
    await db.exec(`
    INSERT INTO profiles SELECT n::text,'maker'||n FROM generate_series(1,10) n;
    INSERT INTO rounds VALUES ('2001-01-01 06:00+09','test','plane');
    INSERT INTO entries(round_start,creator,title,asset)
    SELECT starts_at,id,nickname,'photo' FROM profiles CROSS JOIN rounds WHERE id::int<=5;
    INSERT INTO votes SELECT round_start,n::text,creator::int,id,creator FROM entries
      CROSS JOIN generate_series(6,8) n WHERE creator::int <= 3;
  `)
    for (const version of ['002', '003'])
      await db.exec(await readFile('db/' + version + '.sql', 'utf8'))
    const { rows } = await db.query<{ place: number; medal: number | null }>(
      'SELECT place,medal FROM standings ORDER BY place',
    )
    assert.deepEqual(
      rows.map((r) => r.place),
      [1, 1, 1, 4, 4],
    )
    assert.deepEqual(
      rows.map((r) => r.medal),
      [1, 1, 1, null, null],
    )
    for (const sql of [
      "UPDATE entries SET title='late'",
      'DELETE FROM votes',
      "INSERT INTO chat(round_start,author,body) SELECT starts_at,'1','late' FROM rounds",
    ])
      await assert.rejects(db.exec(sql), /Round closed/)
  } finally {
    await db.close()
  }
})
