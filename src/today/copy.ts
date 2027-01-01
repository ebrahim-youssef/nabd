export const TODAY_COPY = {
  title: 'اليوم',
  previousDay: 'اليوم السابق',
  nextDay: 'اليوم التالي',
  anyTime: 'في أي وقت',
  goals: { week: 'هذا الأسبوع', month: 'هذا الشهر' },
  plannedToday: 'اليوم في خطتك',
  until: 'حتى',
  recorded: 'تم تسجيل',
  loadFailed: 'تعذّر تحميل اليوم. حاول مرة أخرى.',
  refreshFailed: 'تعذّر تحديث القائمة. حاول مرة أخرى.',
  retry: 'إعادة المحاولة',
  unavailable: 'لا توجد خطة لهذا اليوم.',
  saveFailed: (label: string) => `تعذّر حفظ ${label}. حاول مرة أخرى.`,
} as const

export function daySpan(weekday: string, nextWeekday: string): string {
  return `من فجر ${weekday} إلى فجر ${nextWeekday}`
}
