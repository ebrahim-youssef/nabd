import { toArabicIndic } from '../lib/format'
import {
  CUSTOM_ITEM_LABELS,
  FASTING_LABELS,
  QURAN_LABELS,
  RAKAH_LABELS,
} from '../content/customWirdLabels'
import type { CustomWirdChoices } from '../wird/customWirdAnswers'
import {
  ADHKAR_RULE_CHOICES,
  CHARITY_CHOICES,
  CONGREGATION_CHOICES,
  CUSTOM_WIRD_COPY,
  FAMILY_TIES_CHOICES,
  SUNNAH_CHOICES,
} from './copy'

export const SECTION_COUNT = CUSTOM_WIRD_COPY.sections.length
export const REVIEW_STEP = SECTION_COUNT
const TOTAL_NIGHT_RAKAHS = 11

export const SMALLEST_WIRD: CustomWirdChoices = {
  congregation: false,
  sunnah: 'none',
  adhkarRule: 'all',
  counterTarget: 10,
  quran: 'ayah',
  duha: 0,
  night: 'none',
  witrRakahs: null,
  fasting: 'none',
  charity: 'none',
  repentance: false,
  familyTies: 'none',
}

function labelOf<T>(choices: { value: T; label: string }[], value: T): string {
  return choices.find((choice) => choice.value === value)?.label ?? ''
}

export function nightRakahsNote(choices: CustomWirdChoices): string | null {
  if (choices.night !== 'witr-qiyam' || choices.witrRakahs === null) return null
  const qiyam = TOTAL_NIGHT_RAKAHS - choices.witrRakahs
  return qiyam === 0
    ? CUSTOM_WIRD_COPY.night.allWitr
    : CUSTOM_WIRD_COPY.night.qiyamRest(RAKAH_LABELS[qiyam])
}

function summarizeNight(choices: CustomWirdChoices): string[] {
  if (choices.night === 'none') return []
  const witr = choices.witrRakahs
    ? `${CUSTOM_ITEM_LABELS.witr}: ${RAKAH_LABELS[choices.witrRakahs]}`
    : CUSTOM_ITEM_LABELS.witr
  if (choices.night === 'witr' || choices.witrRakahs === TOTAL_NIGHT_RAKAHS) return [witr]
  const qiyam = choices.witrRakahs
    ? `${CUSTOM_ITEM_LABELS.qiyam}: ${RAKAH_LABELS[TOTAL_NIGHT_RAKAHS - choices.witrRakahs]}`
    : CUSTOM_ITEM_LABELS.qiyam
  return [witr, qiyam]
}

// Arabic counts 3 to 10 take the plural noun; the other counts offered here take the singular.
function timesNoun(count: number): string {
  const lastTwoDigits = count % 100
  return lastTwoDigits >= 3 && lastTwoDigits <= 10 ? 'مرات' : 'مرة'
}

export function summarizeSections(choices: CustomWirdChoices): string[] {
  const { other } = CUSTOM_WIRD_COPY
  const sections = [
    [
      `${CUSTOM_WIRD_COPY.prayers.congregation} ${labelOf(CONGREGATION_CHOICES, choices.congregation)}`,
      labelOf(SUNNAH_CHOICES, choices.sunnah),
    ],
    [
      `أذكار الصباح والمساء تُحسب ${labelOf(ADHKAR_RULE_CHOICES, choices.adhkarRule)}`,
      `كل ذكر ${toArabicIndic(choices.counterTarget)} ${timesNoun(choices.counterTarget)}`,
      QURAN_LABELS[choices.quran],
    ],
    [
      ...(choices.duha ? [`${CUSTOM_ITEM_LABELS.duha}: ${RAKAH_LABELS[choices.duha]}`] : []),
      ...summarizeNight(choices),
    ],
    choices.fasting === 'none' ? [] : [FASTING_LABELS[choices.fasting]],
    [
      ...(choices.charity === 'none'
        ? []
        : [`${other.charity} ${labelOf(CHARITY_CHOICES, choices.charity)}`]),
      ...(choices.repentance ? [other.repentance] : []),
      ...(choices.familyTies === 'none'
        ? []
        : [`${other.familyTies} ${labelOf(FAMILY_TIES_CHOICES, choices.familyTies)}`]),
    ],
  ]
  return sections.map((lines) => lines.join('\n') || CUSTOM_WIRD_COPY.nothingAdded)
}
