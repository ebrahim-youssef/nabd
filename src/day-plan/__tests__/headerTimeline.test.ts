import {
  formatRemaining,
  isDaylight,
  moonPhase,
  resolveHeaderInterval,
  resolveSecondaryMilestone,
} from '../headerTimeline'

const hour = 3_600_000
const times = {
  fajr: 28 * hour,
  sunrise: 30 * hour,
  dhuhr: 36 * hour,
  asr: 39 * hour,
  maghrib: 42 * hour,
  isha: 44 * hour,
}
const nextFajr = 52 * hour

test('intervals switch at each boundary', () => {
  const points = [
    times.fajr,
    times.sunrise,
    times.dhuhr,
    times.asr,
    times.maghrib,
    times.isha,
    nextFajr,
  ]
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index]
    const end = points[index + 1]
    expect(resolveHeaderInterval(start, times, nextFajr)).toMatchObject({
      start: { at: start },
      end: { at: end },
      progress: 0,
    })
    expect(resolveHeaderInterval(start + 1, times, nextFajr)?.start.at).toBe(start)
    expect(resolveHeaderInterval(end - 1, times, nextFajr)?.end.at).toBe(end)
  }
  expect(resolveHeaderInterval(nextFajr, times, nextFajr)).toBeNull()
  expect(resolveHeaderInterval(nextFajr + 1, times, nextFajr)).toBeNull()
  expect(resolveHeaderInterval(times.fajr - 1, times, nextFajr)).toBeNull()
  expect(resolveHeaderInterval(times.isha, times, null)).toBeNull()
  expect(resolveHeaderInterval(times.fajr, { ...times, sunrise: NaN }, nextFajr)).toBeNull()
  expect(resolveHeaderInterval(times.fajr, { ...times, sunrise: times.fajr }, nextFajr)).toBeNull()
})

test('invalid days and next fajr are rejected where needed', () => {
  for (const invalidNextFajr of [null, NaN, times.isha]) {
    expect(resolveHeaderInterval(times.isha, times, invalidNextFajr)).toBeNull()
    expect(resolveSecondaryMilestone(times.isha, times, invalidNextFajr)).toBeNull()
    expect(resolveHeaderInterval(times.dhuhr, times, invalidNextFajr)?.start.id).toBe('dhuhr')
  }
  const invalidTimes = { ...times, sunrise: times.fajr }
  for (const now of [times.fajr - 1, times.fajr, times.dhuhr, times.isha, 48 * hour]) {
    expect(resolveHeaderInterval(now, invalidTimes, nextFajr)).toBeNull()
    expect(resolveSecondaryMilestone(now, invalidTimes, nextFajr)).toBeNull()
    expect(isDaylight(now, invalidTimes)).toBe(false)
  }
})

test('daylight uses sunrise and maghrib boundaries', () => {
  for (const offset of [-1, 0, 1]) {
    expect(isDaylight(times.sunrise + offset, times)).toBe(offset >= 0)
    expect(isDaylight(times.maghrib + offset, times)).toBe(offset < 0)
  }
})

test('secondary milestones switch at their boundaries including after midnight', () => {
  const middle = 47 * hour
  const last = times.maghrib + ((nextFajr - times.maghrib) * 2) / 3
  const at = (now: number) => resolveSecondaryMilestone(now, times, nextFajr)?.id ?? null
  for (const [boundary, before, after] of [
    [times.fajr, null, 'duhaStart'],
    [times.sunrise + 15 * 60_000, 'duhaStart', null],
    [times.maghrib, null, 'middleOfNight'],
    [middle, 'middleOfNight', 'lastThird'],
    [last, 'lastThird', null],
  ] as const) {
    expect(at(boundary - 1)).toBe(before)
    expect(at(boundary)).toBe(after)
    expect(at(boundary + 1)).toBe(after)
  }
  expect(at(48 * hour)).toBe('lastThird')
  expect(resolveHeaderInterval(48 * hour, times, nextFajr)).toMatchObject({
    start: { id: 'isha' },
    end: { id: 'fajr' },
  })
  expect(at(times.fajr - 1)).toBeNull()
})

test('formats Arabic durations', () => {
  const examples: [number, string][] = [
    [1, 'بعد دقيقة'],
    [2, 'بعد دقيقتين'],
    [3, 'بعد ٣ دقائق'],
    [10, 'بعد ١٠ دقائق'],
    [11, 'بعد ١١ دقيقة'],
    [60, 'بعد ساعة'],
    [61, 'بعد ساعة ودقيقة'],
    [120, 'بعد ساعتين'],
  ]
  for (const [minutes, expected] of examples)
    expect(formatRemaining(minutes * 60_000)).toBe(expected)
  expect(formatRemaining(59_999)).toBe('بعد أقل من دقيقة')
  expect(formatRemaining(59 * 60_000 + 1000)).toBe('بعد ساعة')
})

test('moon phases grow to full and then wane', () => {
  const phases = [1, 2, 15, 16, 30].map(moonPhase)
  expect(phases[0].illuminatedFraction).toBeLessThan(phases[1].illuminatedFraction)
  expect(phases[2].illuminatedFraction).toBe(1)
  expect(phases.map((phase) => phase.waxing)).toEqual([true, true, true, false, false])
  expect(phases[4].illuminatedFraction).toBeLessThan(phases[3].illuminatedFraction)
})
