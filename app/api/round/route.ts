import { database } from '../../../lib/database'
import { roundAt } from '../../../lib/round'

export const dynamic = 'force-dynamic'
export async function GET() {
  try {
    const db = await database()
    const now = Date.now()
    const r = roundAt(now)
    const [data] = await db.query(
      'SELECT title,art FROM rounds WHERE starts_at=$1',
      [new Date(r.start).toISOString()],
    )
    return Response.json(data ? { ...r, now, ...data } : null, {
      status: data ? 200 : 404,
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch {
    return Response.json({ error: '미션을 불러오지 못했어.' }, { status: 503 })
  }
}
