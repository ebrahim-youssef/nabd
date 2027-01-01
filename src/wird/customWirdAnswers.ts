import { isDayId } from '../lib/day'
import type { CustomWirdAnswers } from './types'

const ANSWER_CHOICES = {
  sunnah: ['none', 'confirmed', 'all'],
  adhkarRule: ['all', 'any'],
  quran: [
    'ayah',
    'half-page',
    'page',
    'quarter',
    'hizb',
    'juz',
    'two-juz',
    'three-juz',
    'five-juz',
  ],
  duha: [0, 2, 4],
  night: ['none', 'witr', 'witr-qiyam'],
  witrRakahs: [null, 1, 3, 5, 7, 11],
  fasting: ['none', 'three-days', 'mon-thu', 'both', 'alternate'],
  charity: ['none', 'day', 'week', 'month'],
  familyTies: ['none', 'week', 'month'],
} as const
export const PRESET_COUNTER_TARGETS = [10, 20, 50, 100, 200, 500]
const MIN_FREE_COUNTER_TARGET = 1000
const MAX_COUNTER_TARGET = 99999

export function parseCounterTarget(text: string): number | null {
  const digits = text
    .trim()
    .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) =>
      String(digit.charCodeAt(0) - (digit.charCodeAt(0) >= 0x06f0 ? 0x06f0 : 0x0660)),
    )
  if (!/^[0-9]+$/.test(digits)) return null
  const value = Number(digits)
  return value >= MIN_FREE_COUNTER_TARGET && value <= MAX_COUNTER_TARGET ? value : null
}

export type CustomWirdChoices = Omit<CustomWirdAnswers, 'fastingAnchorDay'>

export function parseCustomWirdChoices(value: unknown): CustomWirdChoices | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const input = value as Record<string, unknown>
  for (const [key, allowed] of Object.entries(ANSWER_CHOICES)) {
    if (!(allowed as readonly unknown[]).includes(input[key])) return null
  }
  if (typeof input.congregation !== 'boolean' || typeof input.repentance !== 'boolean') return null
  const target = input.counterTarget
  if (
    typeof target !== 'number' ||
    !Number.isInteger(target) ||
    !(
      PRESET_COUNTER_TARGETS.includes(target) ||
      (target >= MIN_FREE_COUNTER_TARGET && target <= MAX_COUNTER_TARGET)
    )
  )
    return null
  if (input.night === 'none' && input.witrRakahs !== null) return null
  const {
    congregation,
    sunnah,
    adhkarRule,
    counterTarget,
    quran,
    duha,
    night,
    witrRakahs,
    fasting,
    charity,
    repentance,
    familyTies,
  } = input
  return {
    congregation,
    sunnah,
    adhkarRule,
    counterTarget,
    quran,
    duha,
    night,
    witrRakahs,
    fasting,
    charity,
    repentance,
    familyTies,
  } as CustomWirdChoices
}

export function parseCustomWirdAnswers(value: unknown): CustomWirdAnswers | null {
  const choices = parseCustomWirdChoices(value)
  if (!choices) return null
  const input = value as Record<string, unknown>
  const anchor = input.fastingAnchorDay
  if (
    choices.fasting === 'alternate'
      ? !(typeof anchor === 'string' && isDayId(anchor))
      : anchor !== null
  )
    return null
  return { ...choices, fastingAnchorDay: anchor } as CustomWirdAnswers
}
