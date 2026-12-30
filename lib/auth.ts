import { betterAuth } from 'better-auth'
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { headers } from 'next/headers'
import { database } from './database'
import * as schema from './auth-schema'

export const local =
  process.env.NODE_ENV === 'development' &&
  !process.env.VERCEL &&
  !process.env.DATABASE_URL &&
  process.env.MJ_LOCAL_LOGIN === '1'
const provider = (name: string) => {
  const clientId = process.env[name + '_CLIENT_ID'],
    clientSecret = process.env[name + '_CLIENT_SECRET']
  return clientId && clientSecret ? { clientId, clientSecret } : undefined
}
const providers = {
  google: provider('GOOGLE'),
  github: provider('GITHUB'),
  kakao: provider('KAKAO'),
}
export const enabled = Object.entries(providers)
  .filter(([, v]) => v)
  .map(([k]) => k)
async function create() {
  const db = await database()
  const baseURL = process.env.BETTER_AUTH_URL
  if (!baseURL || !process.env.BETTER_AUTH_SECRET)
    throw Error('Missing Better Auth environment')
  if (local && !['127.0.0.1', 'localhost'].includes(new URL(baseURL).hostname))
    throw Error('Local login requires loopback')
  return betterAuth({
    baseURL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db.orm, { provider: 'pg', schema }),
    socialProviders: Object.fromEntries(
      Object.entries(providers).filter(([, v]) => v),
    ),
    emailAndPassword: { enabled: local },
    account: { accountLinking: { enabled: false } },
  })
}
let instance: ReturnType<typeof create> | undefined
export function auth() {
  return (instance ??= create())
}
export async function viewer() {
  if (!process.env.BETTER_AUTH_SECRET || !process.env.BETTER_AUTH_URL) return
  return (await (await auth()).api.getSession({ headers: await headers() }))
    ?.user.id
}
