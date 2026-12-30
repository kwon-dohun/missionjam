import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'
import { roundAt } from '../lib/round'

test('schema replays, allowed formats, voting activity, revisions and manual reports', async () => {
  const db = new PGlite()
  try {
    for (let i = 0; i < 2; i++)
      for (const n of ['001', '002', '003', '004', '005'])
        await db.exec(await readFile('db/' + n + '.sql', 'utf8'))
    const start = new Date(roundAt(Date.now()).start).toISOString()
    await db.query(
      "insert into rounds(starts_at,title,art,formats) values($1,'live','plane',array['web'])",
      [start],
    )
    await db.exec(
      "insert into profiles(id,nickname) values('a','one'),('b','two')",
    )
    await assert.rejects(
      db.exec(
        "insert into entries(round_start,creator,title,asset,format) select starts_at,'a','video','https://example.com','video' from rounds",
      ),
      /Unsupported entry format/,
    )
    await db.exec(`
    insert into entries(round_start,creator,title,asset,format) select starts_at,'a','work','https://example.com','web' from rounds;
    insert into votes select round_start,'b',1,id,creator from entries;
    update entries set title='revised';
    insert into comments(entry_id,author,body) select id,'b','hi' from entries;
    insert into chat(round_start,author,body) select starts_at,'b','hello' from rounds;
    insert into reports(reporter,kind,target,reason,snapshot) select 'b','entry',id,'reason',title from entries;
  `)
    const result = await db.query(
      'select votes,place,activity::int,(select count(*)::int from revisions) as changes from leaderboard cross join rounds',
    )
    assert.deepEqual(result.rows, [
      { votes: 1, place: 1, activity: 5, changes: 2 },
    ])
    await assert.rejects(
      db.exec(
        "insert into reports(reporter,kind,target,reason,snapshot) select 'b','entry',id,'again',title from entries",
      ),
      { code: '23505' },
    )
    await assert.rejects(db.exec("insert into blocks values('b','b')"), {
      code: '23514',
    })
  } finally {
    await db.close()
  }
})
