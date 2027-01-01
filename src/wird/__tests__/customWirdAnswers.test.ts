import {
  parseCounterTarget,
  parseCustomWirdAnswers,
  parseCustomWirdChoices,
} from '../customWirdAnswers'
import type { CustomWirdAnswers } from '../types'

const answers: CustomWirdAnswers = {
  congregation: false,
  sunnah: 'none',
  adhkarRule: 'all',
  counterTarget: 10,
  quran: 'ayah',
  duha: 0,
  night: 'none',
  witrRakahs: null,
  fasting: 'none',
  fastingAnchorDay: null,
  charity: 'none',
  repentance: false,
  familyTies: 'none',
}

describe('custom answers', () => {
  it('drops unknown fields', () =>
    expect(parseCustomWirdAnswers({ ...answers, extra: 1 })).toEqual(answers))
  it.each(Object.keys(answers))('rejects invalid %s', (key) => {
    expect(parseCustomWirdAnswers({ ...answers, [key]: 'invalid' })).toBeNull()
  })
  it.each(['1000', '١٠٠٠', '۱۰۰۰'])('accepts digits %s', (text) => {
    expect(parseCounterTarget(text)).toBe(1000)
  })
  it.each(['', '-1000', '1,000', '1000.0', '999', '100000'])('rejects %s', (text) => {
    expect(parseCounterTarget(text)).toBeNull()
  })

  it.each([
    { night: 'none', witrRakahs: 3 },
    { fasting: 'alternate', fastingAnchorDay: null },
    { fasting: 'alternate', fastingAnchorDay: '2027-02-30' },
    { fasting: 'mon-thu', fastingAnchorDay: '2027-01-02' },
    { counterTarget: 30 },
    { counterTarget: 999 },
    { counterTarget: 1000.5 },
    { counterTarget: 100_000 },
  ])('rejects the combination %j', (change) => {
    expect(parseCustomWirdAnswers({ ...answers, ...change })).toBeNull()
  })

  it.each([null, undefined, [], 'answers'])('rejects %j as answers', (value) => {
    expect(parseCustomWirdAnswers(value)).toBeNull()
  })
})

describe('custom choices', () => {
  const { fastingAnchorDay: _anchor, ...choices } = answers

  it('accepts valid choices and drops extra fields', () => {
    expect(parseCustomWirdChoices({ ...choices, extra: 1 })).toEqual(choices)
  })

  it('rejects a missing field', () => {
    const { sunnah: _sunnah, ...missing } = choices
    expect(parseCustomWirdChoices(missing)).toBeNull()
  })
})
