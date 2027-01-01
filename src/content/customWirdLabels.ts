import type { CustomWirdAnswers } from '../wird/types'

export const QURAN_LABELS: Record<CustomWirdAnswers['quran'], string> = {
  ayah: 'قراءة آية من القرآن',
  'half-page': 'قراءة نصف صفحة من القرآن',
  page: 'قراءة صفحة من القرآن',
  quarter: 'قراءة ربع من القرآن',
  hizb: 'قراءة حزب من القرآن',
  juz: 'قراءة جزء من القرآن',
  'two-juz': 'قراءة جزأين من القرآن',
  'three-juz': 'قراءة ٣ أجزاء من القرآن',
  'five-juz': 'قراءة ٥ أجزاء من القرآن',
}

export const FASTING_LABELS: Record<Exclude<CustomWirdAnswers['fasting'], 'none'>, string> = {
  'three-days': 'صيام ثلاثة أيام من الشهر',
  'mon-thu': 'صيام الإثنين والخميس',
  both: 'صيام الإثنين والخميس وثلاثة أيام من الشهر',
  alternate: 'صيام يوم وإفطار يوم',
}

export const RAKAH_LABELS: Record<number, string> = {
  1: 'ركعة واحدة',
  2: 'ركعتان',
  3: '٣ ركعات',
  4: '٤ ركعات',
  5: '٥ ركعات',
  6: '٦ ركعات',
  7: '٧ ركعات',
  8: '٨ ركعات',
  10: '١٠ ركعات',
  11: '١١ ركعة',
}

export const CUSTOM_ITEM_LABELS = {
  witr: 'صلاة الوتر',
  qiyam: 'قيام الليل',
  duha: 'صلاة الضحى',
  charity: 'الصدقة',
  repentance: 'التوبة قبل النوم',
  familyTies: 'صلة الرحم',
  dhuhrEitherWay: '٤ قبل الظهر وركعتان بعدها، أو العكس',
} as const
