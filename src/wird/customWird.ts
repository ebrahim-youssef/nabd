import { AREAS, dhikrCounters, MORNING_EVENING, prayerItems } from '../content/levels'
import {
  CUSTOM_ITEM_LABELS,
  FASTING_LABELS,
  QURAN_LABELS,
  RAKAH_LABELS,
} from '../content/customWirdLabels'
import type { CustomWirdAnswers, WirdDefinition, WirdItem } from './types'

const ALL_SUNNAH_RAKAHS: Record<string, [number, number]> = {
  fajr: [2, 0],
  dhuhr: [4, 4],
  asr: [4, 0],
  maghrib: [2, 2],
  isha: [2, 4],
}

function buildPrayers(answers: CustomWirdAnswers): WirdItem[] {
  if (answers.sunnah !== 'all') {
    return prayerItems(answers.congregation, answers.sunnah === 'confirmed').filter(
      (item) => !item.id.startsWith('prayer-adhkar-'),
    )
  }
  const prayers = prayerItems(false)
  const congregationPrayers = prayerItems(answers.congregation)
  return prayers.flatMap((prayer, index) => {
    const [before, after] = ALL_SUNNAH_RAKAHS[prayer.id]
    const makeSunnah = (position: 'before' | 'after', count: number): WirdItem => ({
      id: `rawatib-${prayer.id}-${position}`,
      areaId: 'prayers',
      kind: 'checkbox',
      label: `سنة ${prayer.label} ${position === 'before' ? 'القبلية' : 'البعدية'}`,
      minimum: RAKAH_LABELS[count],
    })
    return [
      ...(before ? [makeSunnah('before', before)] : []),
      congregationPrayers[index],
      ...(after ? [makeSunnah('after', after)] : []),
    ]
  })
}

function buildOptionalItems(answers: CustomWirdAnswers): WirdItem[] {
  const items: WirdItem[] = []
  const add = (id: string, label: string, extra: Partial<WirdItem> = {}) => {
    items.push({ id, areaId: 'tatawwu', label, kind: 'checkbox', optional: true, ...extra })
  }
  if (answers.duha) add('duha', CUSTOM_ITEM_LABELS.duha, { minimum: RAKAH_LABELS[answers.duha] })
  if (answers.night !== 'none') {
    add(
      'witr',
      CUSTOM_ITEM_LABELS.witr,
      answers.witrRakahs ? { minimum: RAKAH_LABELS[answers.witrRakahs] } : {},
    )
    const remainder = answers.witrRakahs === null ? null : 11 - answers.witrRakahs
    if (answers.night === 'witr-qiyam' && remainder !== 0)
      add(
        'qiyam',
        CUSTOM_ITEM_LABELS.qiyam,
        remainder === null ? {} : { minimum: RAKAH_LABELS[remainder] },
      )
  }
  if (answers.fasting !== 'none') {
    const fasting: Partial<WirdItem> = {}
    if (answers.fasting === 'three-days' || answers.fasting === 'both')
      fasting.schedule = { type: 'monthly-goal', target: 3 }
    if (answers.fasting === 'mon-thu' || answers.fasting === 'both') fasting.targetDays = [1, 4]
    if (answers.fasting === 'alternate' && answers.fastingAnchorDay)
      fasting.alternateFrom = answers.fastingAnchorDay
    add('fasting', FASTING_LABELS[answers.fasting], fasting)
  }
  if (answers.charity !== 'none')
    add(
      'charity',
      CUSTOM_ITEM_LABELS.charity,
      answers.charity === 'day'
        ? {}
        : {
            schedule: {
              type: answers.charity === 'week' ? 'weekly-goal' : 'monthly-goal',
              target: 1,
            },
          },
    )
  if (answers.repentance) add('repentance', CUSTOM_ITEM_LABELS.repentance)
  if (answers.familyTies !== 'none')
    add('family-ties', CUSTOM_ITEM_LABELS.familyTies, {
      schedule: { type: answers.familyTies === 'week' ? 'weekly-goal' : 'monthly-goal', target: 1 },
    })
  return items
}

export function buildCustomWird(answers: CustomWirdAnswers): WirdDefinition {
  return {
    source: { kind: 'custom', schemaVersion: 1, answers },
    areas: AREAS,
    items: [
      ...buildPrayers(answers),
      { id: 'quran-custom', areaId: 'quran', label: QURAN_LABELS[answers.quran], kind: 'checkbox' },
      ...MORNING_EVENING.map((item) =>
        answers.adhkarRule === 'any' ? { ...item, completion: 'any' as const } : item,
      ),
      ...dhikrCounters(answers.counterTarget),
      ...buildOptionalItems(answers),
    ],
  }
}
