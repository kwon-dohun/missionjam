import { viewer } from './auth'
import { rows } from './database'
import { notFound, redirect } from 'next/navigation'

export function isAdmin(id?: string) {
  return (
    !!id &&
    (process.env.MJ_ADMIN_IDS || '')
      .split(',')
      .map((t) => t.trim())
      .includes(id)
  )
}
export async function member() {
  const id = await viewer()
  if (!id || !(await rows('select 1 from profiles where id=$1', [id])).length)
    redirect('/creator')
  return id
}
export async function admin() {
  const id = await member()
  if (!isAdmin(id)) notFound()
  return id
}
