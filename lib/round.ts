export const duration = 8 * 3600000
export function roundAt(time: number) {
  // KST 06:00 is UTC 21:00 on the previous calendar day.
  const ordinal = Math.floor((time + 3 * 3600000) / duration)
  const start = ordinal * duration - 3 * 3600000
  return { start, end: start + duration, slot: ordinal % 3 }
}
export type Round = ReturnType<typeof roundAt> & {
  title: string
  art: 'plane' | 'plant' | 'ramen'
  now: number
}

