import type { DayPrayerTimes } from '../prayer-times/logic'

export type ThemeStage = 'light' | 'afternoon' | 'dusk' | 'dark'

export function resolveThemeStage(
  now: number,
  times: DayPrayerTimes,
): { stage: ThemeStage; changesAt: number | null } {
  const starts: { at: number; stage: ThemeStage }[] = [
    { at: times.fajr, stage: 'dusk' },
    { at: (times.fajr + times.sunrise) / 2, stage: 'afternoon' },
    { at: times.sunrise, stage: 'light' },
    { at: times.asr, stage: 'afternoon' },
    { at: times.maghrib, stage: 'dusk' },
    { at: times.isha, stage: 'dark' },
  ]
  let stage: ThemeStage = 'dark'
  for (const start of starts) {
    if (now < start.at) return { stage, changesAt: start.at }
    stage = start.stage
  }
  return { stage, changesAt: null }
}
