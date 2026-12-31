import type { DayId } from '../wird/types'

const NOON_HOUR = 12

// The Hijri day turns at maghrib, so the evening moon belongs to the next civil date. `day` is the
// wird day: between fajr and sunrise it is already the date that night belonged to.
export function moonHijriDay(day: DayId, now: number, maghrib: number): number {
  const [year, month, dayOfMonth] = day.split('-').map(Number)
  const eveningOffset = now >= maghrib ? 1 : 0
  const date = new Date(year, month - 1, dayOfMonth + eveningOffset, NOON_HOUR)
  const hijriDay = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric' })
  return Number.parseInt(hijriDay.format(date), 10)
}
