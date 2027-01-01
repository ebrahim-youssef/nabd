// Our own grouping of the chapters of Hisn al-Muslim by situation. It is not part of the book and
// makes no claim that one chapter is more virtuous than another (ADR-0026).

export type HisnGroup = {
  id: string
  title: string
  chapters: number[]
}

export const HISN_GROUPS: HisnGroup[] = [
  {
    id: 'prayer',
    title: 'الصلاة والمسجد',
    chapters: [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 32, 33, 42],
  },
  { id: 'day-and-sleep', title: 'الصباح والمساء والنوم', chapters: [27, 28, 29, 30, 31, 1] },
  {
    id: 'home',
    title: 'الطهارة واللباس والمنزل',
    chapters: [6, 7, 8, 9, 2, 3, 4, 5, 10, 11],
  },
  {
    id: 'food',
    title: 'الطعام والشراب والصيام',
    chapters: [69, 70, 71, 72, 76, 68, 73, 74, 75],
  },
  { id: 'remembrance', title: 'الذكر والاستغفار', chapters: [129, 44, 130, 131, 107] },
  {
    id: 'distress',
    title: 'الهم والكرب والحاجة',
    chapters: [34, 35, 41, 43, 46, 82, 45, 40, 92, 94, 125, 126, 128, 88, 36, 37, 38, 39],
  },
  {
    id: 'illness',
    title: 'المرض والموت والجنازة',
    chapters: [124, 49, 50, 83, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60],
  },
  {
    id: 'people',
    title: 'الأسرة والمعاملات',
    chapters: [
      108, 109, 77, 78, 84, 85, 86, 87, 89, 90, 91, 93, 106, 122, 123, 112, 113, 114, 79, 80, 81,
      47, 48, 98, 132,
    ],
  },
  {
    id: 'travel',
    title: 'السفر والحج والعمرة',
    chapters: [
      95, 96, 100, 101, 102, 97, 104, 103, 99, 105, 115, 116, 117, 118, 119, 120, 121, 127,
    ],
  },
  {
    id: 'weather',
    title: 'المطر والظواهر الطبيعية',
    chapters: [61, 62, 63, 64, 65, 66, 67, 110, 111],
  },
]

// Chapters that overlap a set with a counter on the adhkar page.
export const HISN_READER_LINKS: Partial<Record<number, string[]>> = {
  25: ['after-prayer'],
  27: ['morning', 'evening'],
  28: ['sleep'],
}
