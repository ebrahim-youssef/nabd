import { toArabicIndic } from '../lib/format'
import type { DayPrayerTimes } from '../prayer-times/logic'
import { DAY_MARKER_LABELS } from './copy'
import { DUHA_START_AFTER_SUNRISE_MS, isUsableDayTimes, nightTimings } from './logic'
import type { DayPlanMarker } from './types'

const MINUTE_MS = 60_000
const MINUTES_PER_HOUR = 60

// The header's clock and the wird day turn over in separate renders. Holding the clock inside the
// given day keeps the times on screen until the new day arrives.
export function clampToWirdDay(
  now: number,
  times: DayPrayerTimes,
  nextFajr: number | null,
): number {
  const lastMoment = nextFajr !== null && nextFajr > times.isha ? nextFajr - 1 : now
  return Math.max(times.fajr, Math.min(now, lastMoment))
}

export function resolveHeaderInterval(
  now: number,
  times: DayPrayerTimes,
  nextFajr: number | null,
): { start: DayPlanMarker; end: DayPlanMarker; progress: number } | null {
  if (!isUsableDayTimes(times) || !Number.isFinite(now)) return null
  const events = [
    { id: 'fajr', label: DAY_MARKER_LABELS.fajr, at: times.fajr },
    { id: 'sunrise', label: DAY_MARKER_LABELS.sunrise, at: times.sunrise },
    { id: 'dhuhr', label: DAY_MARKER_LABELS.dhuhr, at: times.dhuhr },
    { id: 'asr', label: DAY_MARKER_LABELS.asr, at: times.asr },
    { id: 'maghrib', label: DAY_MARKER_LABELS.maghrib, at: times.maghrib },
    { id: 'isha', label: DAY_MARKER_LABELS.isha, at: times.isha },
    { id: 'fajr', label: DAY_MARKER_LABELS.fajr, at: nextFajr },
  ]
  for (let index = 0; index < events.length - 1; index += 1) {
    const start = events[index]
    const end = events[index + 1]
    if (
      start.at !== null &&
      end.at !== null &&
      (index < events.length - 2 || (Number.isFinite(end.at) && end.at > times.isha)) &&
      start.at <= now &&
      now < end.at
    ) {
      return {
        start: { ...start, at: start.at },
        end: { ...end, at: end.at },
        progress: (now - start.at) / (end.at - start.at),
      }
    }
  }
  return null
}

export function isDaylight(now: number, times: DayPrayerTimes): boolean {
  return (
    Number.isFinite(now) && isUsableDayTimes(times) && times.sunrise <= now && now < times.maghrib
  )
}

export function resolveSecondaryMilestone(
  now: number,
  times: DayPrayerTimes,
  nextFajr: number | null,
): DayPlanMarker | null {
  if (!isUsableDayTimes(times) || !Number.isFinite(now)) return null
  const duha = times.sunrise + DUHA_START_AFTER_SUNRISE_MS
  if (times.fajr <= now && now < duha)
    return { id: 'duhaStart', label: DAY_MARKER_LABELS.duhaStart, at: duha }
  const maghrib = times.maghrib
  const fajr = nextFajr
  if (fajr === null || !Number.isFinite(fajr) || fajr <= times.isha || now < maghrib || now >= fajr)
    return null
  const night = nightTimings(maghrib, fajr)
  if (now < night.middleOfNight)
    return { id: 'middleOfNight', label: DAY_MARKER_LABELS.middleOfNight, at: night.middleOfNight }
  if (now < night.lastThird)
    return { id: 'lastThird', label: DAY_MARKER_LABELS.lastThird, at: night.lastThird }
  return null
}

function formatUnit(value: number, singular: string, dual: string, plural: string): string {
  if (value === 1) return singular
  if (value === 2) return dual
  return `${toArabicIndic(value)} ${value <= 10 ? plural : singular}`
}

export function formatRemaining(ms: number): string {
  if (ms < MINUTE_MS || !Number.isFinite(ms)) return 'بعد أقل من دقيقة'
  const totalMinutes = Math.ceil(ms / MINUTE_MS)
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR)
  const minutes = totalMinutes % MINUTES_PER_HOUR
  const parts = []
  if (hours) parts.push(formatUnit(hours, 'ساعة', 'ساعتين', 'ساعات'))
  if (minutes) parts.push(formatUnit(minutes, 'دقيقة', 'دقيقتين', 'دقائق'))
  return `بعد ${parts.join(' و')}`
}

export function moonPhase(hijriDay: number): { illuminatedFraction: number; waxing: boolean } {
  const day = Number.isFinite(hijriDay) ? Math.max(1, Math.min(30, hijriDay)) : 1
  const waxing = day <= 15
  const illuminatedFraction = waxing ? day / 15 : (30 - day) / 15
  return { illuminatedFraction, waxing }
}
