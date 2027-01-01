import { FASTING_LABELS } from '../../content/customWirdLabels'
import { WIRD_LEVELS } from '../../content/levels'
import { buildCustomWird } from '../customWird'
import { parseCustomWirdAnswers } from '../customWirdAnswers'
import type { CustomWirdAnswers, WirdItem } from '../types'

const base: CustomWirdAnswers = {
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

describe('custom wird', () => {
  it('builds the smallest plan in order', () => {
    expect(buildCustomWird(base).items.map((item) => item.id)).toEqual([
      'fajr',
      'dhuhr',
      'asr',
      'maghrib',
      'isha',
      'quran-custom',
      'morning-adhkar',
      'evening-adhkar',
      'istighfar',
      'habibatan',
      'baqiyat',
      'tahlil',
      'salawat',
    ])
  })

  it('builds the largest plan', () => {
    const answers: CustomWirdAnswers = {
      ...base,
      congregation: true,
      sunnah: 'all',
      quran: 'five-juz',
      counterTarget: 99_999,
      duha: 4,
      night: 'witr-qiyam',
      witrRakahs: 3,
      fasting: 'both',
      charity: 'day',
      repentance: true,
      familyTies: 'week',
    }
    const { items, source } = buildCustomWird(answers)
    expect(source).toEqual({ kind: 'custom', schemaVersion: 1, answers })
    expect(items.map((item) => item.id)).toEqual([
      'rawatib-fajr-before',
      'fajr',
      'rawatib-dhuhr-before',
      'dhuhr',
      'rawatib-dhuhr-after',
      'rawatib-asr-before',
      'asr',
      'rawatib-maghrib-before',
      'maghrib',
      'rawatib-maghrib-after',
      'rawatib-isha-before',
      'isha',
      'rawatib-isha-after',
      'quran-custom',
      'morning-adhkar',
      'evening-adhkar',
      'istighfar',
      'habibatan',
      'baqiyat',
      'tahlil',
      'salawat',
      'duha',
      'witr',
      'qiyam',
      'fasting',
      'charity',
      'repentance',
      'family-ties',
    ])
    expect(items.find((item) => item.id === 'fajr')?.label).toBe('الفجر (جماعة)')
    expect(items.find((item) => item.id === 'rawatib-fajr-before')?.label).toBe('سنة الفجر القبلية')
    expect(
      items.filter((item) => item.kind === 'counter').every((item) => item.target === 99_999),
    ).toBe(true)
  })

  it('uses the confirmed sunnah of the levels without the after-prayer adhkar', () => {
    const custom = buildCustomWird({ ...base, congregation: true, sunnah: 'confirmed' }).items
    const level = WIRD_LEVELS[1].wird.items.filter((item) => !item.id.startsWith('prayer-adhkar-'))
    const prayers = (items: WirdItem[]) => items.filter((item) => item.areaId === 'prayers')
    expect(prayers(custom)).toEqual(prayers(level))
  })

  it.each([
    ['witr', 3, { witr: '٣ ركعات' }],
    ['witr', null, { witr: undefined }],
    ['witr-qiyam', 1, { witr: 'ركعة واحدة', qiyam: '١٠ ركعات' }],
    ['witr-qiyam', 11, { witr: '١١ ركعة' }],
    ['witr-qiyam', null, { witr: undefined, qiyam: undefined }],
  ] as const)('plans the night for %s with witr %s', (night, witrRakahs, expected) => {
    const { items } = buildCustomWird({ ...base, night, witrRakahs })
    const nightItems = items.filter((item) => item.id === 'witr' || item.id === 'qiyam')
    expect(Object.fromEntries(nightItems.map((item) => [item.id, item.minimum]))).toEqual(expected)
  })

  it.each([
    ['three-days', { schedule: { type: 'monthly-goal', target: 3 } }],
    ['mon-thu', { targetDays: [1, 4] }],
    ['both', { schedule: { type: 'monthly-goal', target: 3 }, targetDays: [1, 4] }],
    ['alternate', { alternateFrom: '2027-01-02' }],
  ] as const)('plans fasting for %s', (fasting, expected) => {
    const fastingAnchorDay = fasting === 'alternate' ? '2027-01-02' : null
    const item = buildCustomWird({ ...base, fasting, fastingAnchorDay }).items.find(
      ({ id }) => id === 'fasting',
    )
    expect(item).toEqual({
      id: 'fasting',
      areaId: 'tatawwu',
      kind: 'checkbox',
      optional: true,
      label: FASTING_LABELS[fasting],
      ...expected,
    })
  })

  it('marks the adhkar sets when any dhikr is enough', () => {
    const { items } = buildCustomWird({ ...base, adhkarRule: 'any' })
    expect(items.filter((item) => item.completion === 'any').map((item) => item.id)).toEqual([
      'morning-adhkar',
      'evening-adhkar',
    ])
  })

  it('counts the week or the month for charity and family ties', () => {
    const { items } = buildCustomWird({ ...base, charity: 'week', familyTies: 'month' })
    expect(items.find((item) => item.id === 'charity')?.schedule).toEqual({
      type: 'weekly-goal',
      target: 1,
    })
    expect(items.find((item) => item.id === 'family-ties')?.schedule).toEqual({
      type: 'monthly-goal',
      target: 1,
    })
  })

  it('keeps every voluntary item out of the day percentage', () => {
    const { items } = buildCustomWird({
      ...base,
      duha: 2,
      night: 'witr-qiyam',
      fasting: 'mon-thu',
      charity: 'day',
      repentance: true,
      familyTies: 'week',
    })
    expect(items.filter((item) => item.areaId === 'tatawwu').every((item) => item.optional)).toBe(
      true,
    )
  })

  it('keeps ids unique and answers valid across choices', () => {
    for (const sunnah of ['none', 'confirmed', 'all'] as const)
      for (const night of ['none', 'witr', 'witr-qiyam'] as const)
        for (const fasting of ['none', 'three-days', 'mon-thu', 'both', 'alternate'] as const) {
          const answers: CustomWirdAnswers = {
            ...base,
            sunnah,
            night,
            fasting,
            fastingAnchorDay: fasting === 'alternate' ? '2027-01-01' : null,
          }
          const definition = buildCustomWird(answers)
          const ids = definition.items.map((item) => item.id)
          expect(new Set(ids).size).toBe(ids.length)
          expect(parseCustomWirdAnswers(answers)).toEqual(answers)
        }
  })
})
