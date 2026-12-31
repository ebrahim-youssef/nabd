import { moonHijriDay } from '../moonHijriDay'

// 2026-02-18 is 1 Ramadan 1447 in the Umm al-Qura calendar.
const maghrib = new Date(2026, 1, 18, 17, 45).getTime()

describe('moonHijriDay', () => {
  it('advances at maghrib', () => {
    expect(moonHijriDay('2026-02-18', maghrib - 1, maghrib)).toBe(1)
    expect(moonHijriDay('2026-02-18', maghrib, maghrib)).toBe(2)
  })

  it('keeps the evening moon after midnight and after the wird day turns at fajr', () => {
    const afterMidnight = new Date(2026, 1, 19, 2).getTime()
    expect(moonHijriDay('2026-02-18', afterMidnight, maghrib)).toBe(2)
    const nextMaghrib = new Date(2026, 1, 19, 17, 46).getTime()
    expect(moonHijriDay('2026-02-19', new Date(2026, 1, 19, 5, 30).getTime(), nextMaghrib)).toBe(2)
  })

  it('starts the new month on the evening before its first day', () => {
    const evening = new Date(2026, 1, 17, 18).getTime()
    expect(moonHijriDay('2026-02-17', evening, evening)).toBe(1)
  })
})
