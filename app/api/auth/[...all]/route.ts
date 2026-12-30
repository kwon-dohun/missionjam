import { auth, local } from '../../../../lib/auth'
async function handle(req: Request) {
  if (
    local &&
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.get('host') ?? '')
  )
    return new Response(null, { status: 403 })
  return (await auth()).handler(req)
}
export { handle as GET, handle as POST }
