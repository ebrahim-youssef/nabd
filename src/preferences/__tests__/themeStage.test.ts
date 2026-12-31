import { resolveThemeStage } from '../themeStage'

const times = { fajr: 100, sunrise: 200, dhuhr: 300, asr: 400, maghrib: 500, isha: 600 }
const boundaries = [
  [100, 'dark', 'dusk', 150],
  [150, 'dusk', 'afternoon', 200],
  [200, 'afternoon', 'light', 400],
  [400, 'light', 'afternoon', 500],
  [500, 'afternoon', 'dusk', 600],
  [600, 'dusk', 'dark', null],
] as const

it.each(boundaries)('changes stages at %i', (at, previous, next, following) => {
  expect(resolveThemeStage(at - 1, times)).toEqual({ stage: previous, changesAt: at })
  expect(resolveThemeStage(at, times)).toEqual({ stage: next, changesAt: following })
})

it('returns a future change or null after isha', () => {
  for (let now = 0; now <= 700; now += 1) {
    const { changesAt } = resolveThemeStage(now, times)
    if (now >= times.isha) expect(changesAt).toBeNull()
    else expect(changesAt).toBeGreaterThan(now)
  }
})
