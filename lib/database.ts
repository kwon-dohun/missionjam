import { drizzle as pg } from 'drizzle-orm/postgres-js'
import { drizzle as lite } from 'drizzle-orm/pglite'
import postgres from 'postgres'
import { PGlite } from '@electric-sql/pglite'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

export async function connect(url?: string) {
  if (url) {
    const sql = postgres(url, { max: 3, idle_timeout: 15, prepare: false })
    return {
      orm: pg(sql),
      query: async (text: string, args: string[] = []) =>
        Array.from(await sql.unsafe(text, args)),
      exec: async (text: string) => {
        await sql.unsafe(text).simple()
      },
      close: () => sql.end(),
    }
  }
  if (process.env.VERCEL) throw Error('DATABASE_URL required on Vercel')
  await mkdir('.local', { recursive: true })
  const db = new PGlite(resolve('.local/pg'))
  await db.waitReady
  return {
    orm: lite(db),
    query: async (text: string, args: string[] = []) =>
      (await db.query<Record<string, unknown>>(text, args)).rows,
    exec: async (text: string) => {
      await db.exec(text)
    },
    close: () => db.close(),
  }
}

const state = globalThis as typeof globalThis & {
  missionDb?: ReturnType<typeof connect>
}
export function database() {
  return (state.missionDb ??= connect(process.env.DATABASE_URL))
}
export async function rows<T>(q: string, params: string[] = []) {
  return (await (await database()).query(q, params)) as T[]
}
