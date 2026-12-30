import postgres from 'postgres'
import { PGlite } from '@electric-sql/pglite'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

export async function connect(url?: string) {
  if (url) {
    const sql = postgres(url,{ max: 3, idle_timeout: 15, prepare: false })
    return {
      query: async (text: string, args: string[] = []) => Array.from(await sql.unsafe(text,args)),
      exec: async (text: string) => { await sql.unsafe(text).simple() },
      close: () => sql.end()
    }
  }
  if (process.env.VERCEL) throw Error('DATABASE_URL required on Vercel')
  await mkdir('.local',{recursive:true})
  const db = new PGlite(resolve('.local/pg'))
  await db.waitReady
  return {
    query: async (text: string, args: string[] = []) => (await db.query<Record<string,unknown>>(text,args)).rows,
    exec: async (text: string) => { await db.exec(text) },
    close: () => db.close()
  }
}

