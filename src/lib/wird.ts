import { compareDayId, weekdayOf } from './day'
import type { DayId, WirdEntry, WirdItem, WirdVersion } from '../wird/types'

const MS_PER_DAY = 86_400_000

export function versionInForce(versions: WirdVersion[], day: DayId): WirdVersion | null {
  let best: WirdVersion | null = null
  for (const version of versions) {
    if (compareDayId(version.effectiveFrom, day) > 0) continue
    if (best === null) {
      best = version
      continue
    }
    const byDay = compareDayId(version.effectiveFrom, best.effectiveFrom)
    if (byDay > 0 || (byDay === 0 && version.createdAt > best.createdAt)) best = version
  }
  return best
}

export function isScheduledOn(item: WirdItem, day: DayId): boolean {
  if (item.schedule?.type !== 'weekdays') return true
  return item.schedule.days.includes(weekdayOf(day))
}

export function latestStateByItem(entries: WirdEntry[]): Map<string, boolean> {
  const latestAt = new Map<string, number>()
  const state = new Map<string, boolean>()
  for (const entry of entries) {
    const seen = latestAt.get(entry.itemId)
    if (seen === undefined || entry.at >= seen) {
      latestAt.set(entry.itemId, entry.at)
      state.set(entry.itemId, entry.done)
    }
  }
  return state
}

export function isPlannedOn(item: WirdItem, day: DayId): boolean | undefined {
  if (item.targetDays) return item.targetDays.includes(weekdayOf(day))
  if (!item.alternateFrom) return undefined
  if (compareDayId(day, item.alternateFrom) < 0) return false
  // A bare 'YYYY-MM-DD' parses as UTC midnight, so the difference is a whole number of days.
  const daysSinceAnchor = (Date.parse(day) - Date.parse(item.alternateFrom)) / MS_PER_DAY
  return daysSinceAnchor % 2 === 0
}
