import { toArabicIndic } from '../lib/format'

export const ADHKAR_NATIVE_COPY = {
  completionFailed: 'تعذّر الحفظ، اضغط مرة أخرى.',
  loadFailed: 'تعذّر تحميل العدّ. حاول مرة أخرى.',
} as const

export const CATEGORY_TO_WIRD_ITEM: Record<string, string> = {
  morning: 'morning-adhkar',
  evening: 'evening-adhkar',
} as const

export const ONCE_DAILY_CATEGORIES: ReadonlySet<string> = new Set(['morning', 'evening'])
export const LIST_CATEGORIES: ReadonlySet<string> = new Set(['after-prayer', 'sleep'])
export const DAILY_CATEGORY_ID = 'daily'
export const STRIP_VISIBLE_COUNT = 3

export function formatAdhkarCount(count: number): string {
  const lastHundred = count % 100
  if (count === 1) return 'ذِكر واحد'
  if (count === 2) return 'ذِكران'
  if (lastHundred >= 3 && lastHundred <= 10) return `${toArabicIndic(count)} أذكار`
  if (count > 0 && lastHundred === 0) return `${toArabicIndic(count)} ذكر`
  return `${toArabicIndic(count)} ذكرًا`
}

export const COPY = {
  pageTitle: 'أذكار ونوايا',
  adhkarTab: 'أذكار',
  intentionsTab: 'نوايا',
  libraryTitle: 'الأذكار',
  hubDescription: 'أذكار الصباح والمساء وبعد الصلاة والنوم، بنصوصها ومصادرها.',
  nowInWird: 'الآن في وِردك',
  now: 'الآن',
  begin: 'ابدأ',
  continue: 'أكمل',
  footer: 'أذكار الصباح والمساء تُعلَّم في وِردك تلقائيًا عند إتمامها.',
  morningHint: 'من وِردك اليوم',
  eveningHint: 'من وِردك اليوم',
  progress: (done: number, total: number) =>
    `${toArabicIndic(done)} من ${formatAdhkarCount(total)}`,
  readerFinishedTitle: 'أتممت أذكار هذا القسم',
  readerFinishedBody: 'جُعلت في ميزان حسناتك.',
  readerBack: 'العودة إلى الأذكار',
  readerNext: 'التالي',
  readerCountLabel: 'عدّ',
  readerSaidOnceLabel: 'قرأته',
  hadithGrade: (grade: string) => `درجة الحديث: ${grade}`,
  virtue: 'الفضل',
  readerCount: (count: number, target: number) =>
    `${toArabicIndic(count)} من ${toArabicIndic(target)}`,
  allSectionAdhkar: 'كل أذكار القسم',
  sections: 'أقسام',
  adhkar: 'ذِكرًا',
  finished: 'أتممت أذكار هذا القسم — جُعلت في ميزان حسناتك.',
  markedInWird: 'وعُلّمت في وِردك تلقائيًا ✓',
  restart: 'إعادة',
  tapHint: 'اضغط البطاقة للعدّ',
  done: 'تمّ',
  reset: 'إعادة العدّ',
} as const

export function formatChapterCount(count: number): string {
  const lastHundred = count % 100
  if (count === 1) return 'باب واحد'
  if (count === 2) return 'بابان'
  if (lastHundred >= 3 && lastHundred <= 10) return `${toArabicIndic(count)} أبواب`
  if (count > 0 && lastHundred < 3) return `${toArabicIndic(count)} باب`
  return `${toArabicIndic(count)} بابًا`
}

export const HISN_COPY = {
  title: 'حصن المسلم',
  attribution: 'حصن المسلم من أذكار الكتاب والسنة، لسعيد بن علي بن وهف القحطاني',
  hubDescription: (chapterCount: number) =>
    `الكتاب كاملًا بتخريجه، ${formatChapterCount(chapterCount)}`,
  searchLabel: 'ابحث في الأذكار',
  clearSearch: 'امسح البحث',
  noResults: 'لا توجد نتائج. جرّب كلمة أخرى من الذكر.',
  resultCount: (count: number) => `النتائج: ${formatChapterCount(count)}`,
  authorNotes: 'حاشية المؤلف',
  entryNumber: (entryNumber: number) => `ذكر رقم ${toArabicIndic(entryNumber)} في الكتاب`,
  openWithCounter: (setTitle: string) => `${setTitle} بالعدّاد`,
} as const
