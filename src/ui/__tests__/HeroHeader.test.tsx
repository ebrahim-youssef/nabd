import { act, render, screen } from '@testing-library/react-native'
import { PixelRatio } from 'react-native'

import { HeroHeader } from '../HeroHeader'
import { litMoonPath, MoonPhase } from '../MoonPhase'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const times = {
  fajr: 5 * HOUR,
  sunrise: 7 * HOUR,
  dhuhr: 12 * HOUR,
  asr: 15 * HOUR,
  maghrib: 18 * HOUR,
  isha: 20 * HOUR,
}
const nextFajr = 29 * HOUR
const noLocationPrompt = 'لا نعرف مواقيت الصلاة بعد'

function hero(now: number, overrides: Partial<Parameters<typeof HeroHeader>[0]> = {}) {
  return (
    <HeroHeader
      dateLabel="الأربعاء"
      day="2026-02-18"
      nextFajr={nextFajr}
      noLocationPrompt={noLocationPrompt}
      now={now}
      times={times}
      {...overrides}
    />
  )
}

describe('HeroHeader', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    // React Native's Jest setup reports a font scale of 2, which hides the arc.
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1)
  })
  afterEach(() => {
    jest.restoreAllMocks()
    jest.useRealTimers()
  })

  it('names the next time and the minutes left until it', async () => {
    await render(hero(times.maghrib - 75 * MINUTE))
    expect(screen.getByTestId('hero-expanded')).toBeTruthy()
    expect(screen.getByText('بعد ساعة و١٥ دقيقة')).toBeTruthy()
    expect(screen.getByLabelText(/^العصر .*الوقت الحالي$/)).toBeTruthy()
    expect(screen.getByLabelText(/^المغرب .*الوقت القادم$/)).toBeTruthy()
  })

  it('updates by the minute and moves to the next interval at the boundary', async () => {
    const start = times.maghrib - 2 * MINUTE
    jest.setSystemTime(start)
    await render(hero(start))
    expect(screen.getByText('بعد دقيقتين')).toBeTruthy()
    await act(async () => jest.advanceTimersByTime(MINUTE + 1))
    expect(screen.getByText('بعد أقل من دقيقة')).toBeTruthy()
    await act(async () => jest.advanceTimersByTime(MINUTE))
    expect(screen.getByText('بعد ساعتين')).toBeTruthy()
    expect(screen.getByLabelText(/^العشاء .*الوقت القادم$/)).toBeTruthy()
  })

  it('follows a clock that was moved back', async () => {
    jest.setSystemTime(times.asr)
    const { rerender } = await render(hero(times.asr))
    await act(async () => jest.advanceTimersByTime(MINUTE + 1))
    await rerender(hero(times.dhuhr))
    expect(screen.getByText('بعد ٣ ساعات')).toBeTruthy()
  })

  it('shows one secondary milestone and hides it when none is ahead', async () => {
    const { rerender } = await render(hero(times.maghrib))
    expect(screen.getByText(/^منتصف الليل بعد/)).toBeTruthy()
    await rerender(hero(times.dhuhr))
    expect(screen.queryByText(/^(منتصف الليل|بداية)/)).toBeNull()
  })

  it('puts the coming fajr last in the strip after isha', async () => {
    await render(hero(times.isha))
    const labels = screen.getAllByLabelText(/^(الفجر|الشروق|الظهر|العصر|المغرب|العشاء) /)
    expect(labels).toHaveLength(6)
    expect(labels[5].props.accessibilityLabel).toMatch(/^الفجر .*الوقت القادم$/)
  })

  it('keeps every time and the milestone readable in large text', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1.2999999523)
    await render(hero(times.maghrib))
    expect(screen.getByTestId('hero-large-text')).toBeTruthy()
    expect(screen.getByText(/^منتصف الليل بعد/)).toBeTruthy()
    expect(screen.getAllByLabelText(/^(الفجر|الشروق|الظهر|العصر|المغرب|العشاء) /)).toHaveLength(6)
  })

  it.each([
    ['before the new day arrives', times.isha, nextFajr - MINUTE],
    ['when the new day arrives first', times.fajr - 30_000, times.fajr - 30_000],
  ])('keeps the times on screen at fajr %s', async (_case, now, clock) => {
    jest.setSystemTime(clock)
    await render(hero(now))
    await act(async () => jest.advanceTimersByTime(MINUTE + 1))
    expect(screen.getByTestId('hero-expanded')).toBeTruthy()
    expect(screen.queryByText(noLocationPrompt)).toBeNull()
  })

  it.each([
    ['fajr is not after isha', times.isha, times.isha],
    ['fajr passed before the day turned over', times.isha + 6 * MINUTE, times.isha + 5 * MINUTE],
    ['there is no next fajr', times.isha + HOUR, null],
  ])('keeps the times without a countdown when %s', async (_case, now, earlyFajr) => {
    jest.setSystemTime(now)
    await render(hero(now, { nextFajr: earlyFajr }))
    expect(screen.queryByText(noLocationPrompt)).toBeNull()
    expect(screen.queryByText(/بعد/)).toBeNull()
    expect(screen.getByText('الأربعاء')).toBeTruthy()
    expect(screen.getByLabelText(/^العشاء .*الوقت الحالي$/)).toBeTruthy()
    expect(screen.getAllByLabelText(/^(الفجر|الشروق|الظهر|العصر|المغرب|العشاء) /)).toHaveLength(6)
  })

  it('advances the moon at maghrib without waiting for the parent', async () => {
    const start = times.maghrib - 30_000
    jest.setSystemTime(start)
    await render(hero(start))
    expect(screen.UNSAFE_queryByType(MoonPhase)).toBeNull()
    await act(async () => jest.advanceTimersByTime(30_001))
    // 2026-02-18 is 1 Ramadan, so its evening belongs to 2 Ramadan.
    expect(screen.UNSAFE_getByType(MoonPhase).props.hijriDay).toBe(2)
  })

  it.each([
    ['missing', null],
    ['unordered', { ...times, sunrise: times.fajr }],
  ])('asks for a location when the times are %s', async (_case, badTimes) => {
    await render(hero(times.dhuhr, { times: badTimes }))
    expect(screen.getByText(noLocationPrompt)).toBeTruthy()
    expect(jest.getTimerCount()).toBe(0)
  })

  it('stops its timer when it unmounts', async () => {
    const { unmount } = await render(hero(times.dhuhr))
    expect(jest.getTimerCount()).toBe(1)
    await unmount()
    expect(jest.getTimerCount()).toBe(0)
  })
})

describe('litMoonPath', () => {
  it('lights the right side while waxing and the left while waning', () => {
    expect(litMoonPath(10, 10, 9, 2)).toContain('A 9 9 0 0 1 10.00 19.00')
    expect(litMoonPath(10, 10, 9, 28)).toContain('A 9 9 0 0 0 10.00 19.00')
  })

  it('draws a full circle on day 15 and never an empty moon', () => {
    expect(litMoonPath(10, 10, 9, 15)).toBe(
      'M 10.00 1.00 A 9 9 0 0 1 10.00 19.00 A 9.00 9 0 0 1 10.00 1.00 Z',
    )
    expect(litMoonPath(10, 10, 9, 30)).not.toContain('A 9.00 9')
  })
})
