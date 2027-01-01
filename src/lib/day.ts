import type { DayId } from '../wird/types'

// Pure day helpers. A DayId is the local calendar day 'YYYY-MM-DD'. The current day comes from
// the impure clock (lib/impure/clock) — these functions only transform values passed in, so
// they stay testable with zero mocks.

const DAY_ID_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

// Formats a Date to a DayId in the machine's local timezone. Local (not UTC) is deliberate: a
// wird belongs to the user's calendar day, not the server's.
export function toDayId(date: Date): DayId {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isDayId(value: string): value is DayId {
  const match = DAY_ID_PATTERN.exec(value)
  if (!match) return false

  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  const date = new Date(0)
  date.setUTCFullYear(year, month, day)

  return date.getUTCFullYear() === year && date.getUTCMonth() === month && date.getUTCDate() === day
}

// Lexicographic comparison works for 'YYYY-MM-DD' and matches chronological order. Returns
// negative if a < b, 0 if equal, positive if a > b.
export function compareDayId(a: DayId, b: DayId): number {
  return a < b ? -1 : a > b ? 1 : 0
}

// Weekday of a DayId, 0=Sunday … 6=Saturday. Computed in UTC from the date parts, so it is
// timezone- and DST-proof (a DayId is already the user's local calendar day).
export function weekdayOf(day: DayId): number {
  const [year, month, dayOfMonth] = day.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, dayOfMonth)).getUTCDay()
}

// The calendar month of a DayId, as 'YYYY-MM' (the aggregation window for monthly goals,
// ADR-0008).
export function monthOf(day: DayId): string {
  return day.slice(0, 7)
}

const MS_PER_DAY = 86_400_000

// The calendar day after `day`. Steps in UTC from the date parts, so it is DST-safe.
export function nextDay(day: DayId): DayId {
  const [year, month, dayOfMonth] = day.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, dayOfMonth) + MS_PER_DAY)
  const y = date.getUTCFullYear()
  const m = `${date.getUTCMonth() + 1}`.padStart(2, '0')
  const d = `${date.getUTCDate()}`.padStart(2, '0')
  return `${y}-${m}-${d}`
}

// The calendar day before `day`. Steps in UTC from the date parts, so it is DST-safe.
export function previousDay(day: DayId): DayId {
  const [year, month, dayOfMonth] = day.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, dayOfMonth) - MS_PER_DAY)
  const y = date.getUTCFullYear()
  const m = `${date.getUTCMonth() + 1}`.padStart(2, '0')
  const d = `${date.getUTCDate()}`.padStart(2, '0')
  return `${y}-${m}-${d}`
}

// The `n` calendar days ending at `today`, oldest first (e.g. lastNDays('2026-07-14', 7) →
// 2026-07-08 … 2026-07-14). Steps in UTC so it is DST-safe: it only counts calendar days, never
// wall-clock hours.
export function lastNDays(today: DayId, n: number): DayId[] {
  const [year, month, day] = today.split('-').map(Number)
  const base = Date.UTC(year, month - 1, day)
  const days: DayId[] = []
  for (let offset = n - 1; offset >= 0; offset -= 1) {
    const date = new Date(base - offset * MS_PER_DAY)
    // Format from UTC parts to match the UTC stepping above (avoids a near-midnight tz shift).
    const y = date.getUTCFullYear()
    const m = `${date.getUTCMonth() + 1}`.padStart(2, '0')
    const d = `${date.getUTCDate()}`.padStart(2, '0')
    days.push(`${y}-${m}-${d}`)
  }
  return days
}

// Every calendar day from `from` to `to` inclusive, oldest first (feeds NBD-47 per-item
// history). Returns [] for a reversed range. Steps via nextDay so it is DST-safe; a hard cap
// (~11 years) guards a pathological range from looping unbounded.
const MAX_RANGE_DAYS = 4000

export function daysInRange(from: DayId, to: DayId): DayId[] {
  if (compareDayId(from, to) > 0) return []
  const days: DayId[] = []
  let day = from
  for (let i = 0; i < MAX_RANGE_DAYS && compareDayId(day, to) <= 0; i += 1) {
    days.push(day)
    day = nextDay(day)
  }
  return days
}

const FRIDAY = 5
const SATURDAY = 6

// The Saturday to Friday week that holds `day` (the window for weekly goals, ADR-0027).
export function weekRange(day: DayId): { from: DayId; to: DayId } {
  let from = day
  while (weekdayOf(from) !== SATURDAY) from = previousDay(from)
  let to = day
  while (weekdayOf(to) !== FRIDAY) to = nextDay(to)
  return { from, to }
}
