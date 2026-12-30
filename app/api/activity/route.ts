import { rows } from '../../../lib/database'
import { roundAt } from '../../../lib/round'
export const dynamic = 'force-dynamic'
export async function GET() {
  const start = roundAt(Date.now()).start
  const [r] = await rows<{ value: string }>(
    'select activity::text as value from rounds where starts_at=$1',
    [new Date(start).toISOString()],
  )
  return Response.json(
    { start, activity: r?.value ?? null },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
