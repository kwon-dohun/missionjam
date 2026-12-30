export const formats = {
  image: '이미지',
  video: 'YouTube 영상',
  web: '웹사이트 · 게임 링크',
}
export type Format = keyof typeof formats
export function isFormat(value: string): value is Format {
  return Object.hasOwn(formats, value)
}
export function normalizeLink(raw: string, kind: 'video' | 'web' | 'source') {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return ''
  }
  if (
    u.protocol !== 'https:' ||
    u.username ||
    u.password ||
    u.port ||
    raw.length > 1600
  )
    return ''
  if (kind === 'web') return u.href
  if (kind === 'source') {
    if (
      u.hostname !== 'github.com' ||
      !/^\/[\w-]+\/[\w.-]+\/?$/.test(u.pathname)
    )
      return ''
    return u.origin + u.pathname
  }
  const id =
    u.hostname === 'youtu.be'
      ? u.pathname.slice(1)
      : ['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(u.hostname)
        ? u.pathname === '/watch'
          ? u.searchParams.get('v')
          : u.pathname.match(/^\/(?:shorts|embed)\/([\w-]{11})$/)?.[1]
        : null
  return id && /^[\w-]{11}$/.test(id)
    ? 'https://www.youtube.com/watch?v=' + id
    : ''
}
