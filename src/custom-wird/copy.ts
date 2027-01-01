import { toArabicIndic } from '../lib/format'
import type { CustomWirdAnswers } from '../wird/types'

type Choices<Key extends keyof CustomWirdAnswers> = {
  value: CustomWirdAnswers[Key]
  label: string
  description?: string
}[]

const SUNNAH: Choices<'sunnah'> = [
  { value: 'none', label: 'بدون السنن' },
  {
    value: 'confirmed',
    label: 'الرواتب المؤكدة',
    description:
      'ركعتان قبل الفجر، و٤ قبل الظهر وركعتان بعدها أو العكس، وركعتان بعد المغرب، وركعتان بعد العشاء.',
  },
  {
    value: 'all',
    label: 'المؤكدة وغير المؤكدة',
    description:
      'يزيد على المؤكدة: ركعتان بعد الظهر، و٤ قبل العصر، وركعتان قبل المغرب، وركعتان قبل العشاء وركعتان بعدها.',
  },
]

const FASTING: Choices<'fasting'> = [
  { value: 'none', label: 'بدون صيام تطوّع' },
  { value: 'three-days', label: 'ثلاثة أيام من كل شهر' },
  { value: 'mon-thu', label: 'الإثنين والخميس' },
  {
    value: 'both',
    label: 'الإثنين والخميس وثلاثة أيام من الشهر',
    description: 'صيام الإثنين أو الخميس يُحسب أيضًا من الأيام الثلاثة.',
  },
  {
    value: 'alternate',
    label: 'صيام يوم وإفطار يوم',
    description: 'تظهر أيام الصيام في صفحة اليوم، ويمكنك تسجيل أي يوم تصومه.',
  },
]

export const CUSTOM_WIRD_COPY = {
  title: 'ورد مخصص',
  rowHint: 'اختر بنفسك السنن والأذكار والقرآن والصيام.',
  sections: ['الصلاة والسنن', 'الأذكار والقرآن', 'الضحى وقيام الليل', 'الصيام', 'أعمال أخرى'],
  reviewTitle: 'مراجعة وردك',
  reviewHint: 'اضغط على أي قسم لتعديله.',
  startsTomorrow: 'يبدأ وردك الجديد غدًا، ويبقى ورد اليوم كما هو.',
  startsTomorrowShort: 'يبدأ غدًا',
  nothingAdded: 'لم تضف شيئًا',
  next: 'التالي',
  toReview: 'مراجعة الورد',
  confirm: 'ابدأ بهذا الورد',
  startOver: 'البدء من جديد',
  startedOver: 'عادت الإجابات إلى البداية.',
  saved: 'حُفظ وردك، ويبدأ غدًا.',
  saveFailed: 'تعذّر حفظ وردك. حاول مرة أخرى.',
  loadFailed: 'تعذّر فتح الورد المخصص. حاول مرة أخرى.',
  retry: 'إعادة المحاولة',
  progress: (step: number, total: number) =>
    `الخطوة ${toArabicIndic(step)} من ${toArabicIndic(total)}`,
  prayers: {
    congregation: 'الصلوات الخمس',
    sunnah: 'السنن مع الصلوات',
  },
  adhkar: {
    rule: 'متى تُحسب أذكار الصباح والمساء؟',
    target: 'عدد كل ذكر في اليوم',
    targetHint:
      'العدد نفسه للاستغفار، والحبيبتين، والباقيات الصالحات، والتهليل، والصلاة على النبي ﷺ.',
    otherTarget: 'عدد آخر',
    otherTargetLabel: 'اكتب عددًا من ١٠٠٠ إلى ٩٩٩٩٩',
    quran: 'القرآن كل يوم',
  },
  night: {
    duha: 'صلاة الضحى',
    night: 'صلاة الليل',
    witr: 'عدد ركعات الوتر (اختياري)',
    noWitrCount: 'بدون تحديد',
    allWitr: 'الركعات الإحدى عشرة كلها وتر.',
    qiyamRest: (qiyam: string) => `معها ${qiyam} من القيام، والمجموع ١١ ركعة.`,
  },
  fasting: 'صيام التطوّع',
  other: {
    charity: 'الصدقة',
    repentance: 'التوبة قبل النوم',
    familyTies: 'صلة الرحم',
  },
} as const

export const CONGREGATION_CHOICES: Choices<'congregation'> = [
  { value: false, label: 'منفردًا' },
  { value: true, label: 'في جماعة' },
]
export const SUNNAH_CHOICES = SUNNAH
export const ADHKAR_RULE_CHOICES: Choices<'adhkarRule'> = [
  { value: 'all', label: 'بعد قراءتها كلها' },
  { value: 'any', label: 'بعد أي ذكر منها' },
]
export const QURAN_CHOICES: Choices<'quran'> = [
  { value: 'ayah', label: 'آية' },
  { value: 'half-page', label: 'نصف صفحة' },
  { value: 'page', label: 'صفحة' },
  { value: 'quarter', label: 'ربع' },
  { value: 'hizb', label: 'حزب' },
  { value: 'juz', label: 'جزء' },
  { value: 'two-juz', label: 'جزآن' },
  { value: 'three-juz', label: '٣ أجزاء' },
  { value: 'five-juz', label: '٥ أجزاء' },
]
export const DUHA_CHOICES: Choices<'duha'> = [
  { value: 0, label: 'لا' },
  { value: 2, label: 'ركعتان' },
  { value: 4, label: '٤ ركعات' },
]
export const NIGHT_CHOICES: Choices<'night'> = [
  { value: 'none', label: 'لا' },
  { value: 'witr', label: 'الوتر فقط' },
  { value: 'witr-qiyam', label: 'الوتر والقيام' },
]
export const FASTING_CHOICES = FASTING
export const CHARITY_CHOICES: Choices<'charity'> = [
  { value: 'none', label: 'لا' },
  { value: 'day', label: 'كل يوم' },
  { value: 'week', label: 'كل أسبوع' },
  { value: 'month', label: 'كل شهر' },
]
export const FAMILY_TIES_CHOICES: Choices<'familyTies'> = [
  { value: 'none', label: 'لا' },
  { value: 'week', label: 'كل أسبوع' },
  { value: 'month', label: 'كل شهر' },
]
