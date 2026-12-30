import { connect } from '../../../lib/database'
import { roundAt } from '../../../lib/round'

export const dynamic = 'force-dynamic'
const state = globalThis as typeof globalThis & { missionDb?: ReturnType<typeof connect> }
export async function GET() {
  try {
    const db = await (state.missionDb ??= connect(process.env.DATABASE_URL))
    const now = Date.now()
    const r = roundAt(now)
    const [data] = await db.query('SELECT title,art FROM rounds WHERE starts_at=$1',
      [new Date(r.start).toISOString()])
    return Response.json(data ? {...r, now, ...data} : null,
      {status:data ? 200 : 404, headers:{'Cache-Control':'no-store'}})
  } catch {
    return Response.json({error:'미션을 불러오지 못했어.'},{status:503})
  }
}

