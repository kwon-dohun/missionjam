import { rows } from '../../../lib/database'
export const dynamic = 'force-dynamic'
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id')
  if (
    !id ||
    !/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(id)
  )
    return new Response(null, { status: 404 })
  const [art] = await rows<{ asset: string }>(
    "select asset from entries where id=$1 and format='image' and round_start<=now()",
    [id],
  )
  const prefix = 'data:image/webp;base64,'
  if (!art?.asset.startsWith(prefix)) return new Response(null, { status: 404 })
  return new Response(
    new Uint8Array(Buffer.from(art.asset.slice(prefix.length), 'base64')),
    {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  )
}
