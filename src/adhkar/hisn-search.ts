import { HISN_CHAPTERS } from '../content/hisn'
import type { HisnChapter, HisnEntry } from '../content/hisn'

export type HisnSearchResult = { chapter: HisnChapter; entry?: HisnEntry }

type IndexedChapter = {
  chapter: HisnChapter
  title: string
  intro: string
  entries: { entry: HisnEntry; text: string }[]
}

let index: IndexedChapter[] | undefined

export function normalizeForSearch(text: string): string {
  return text
    .replace(/\[\^\d+\]/g, '')
    .normalize('NFKC')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .normalize('NFD')
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
    .replace(/\u0649/g, '\u064a')
    .replace(/\u0629/g, '\u0647')
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export function isSearchable(query: string): boolean {
  return normalizeForSearch(query).length >= 2
}

export function searchHisn(query: string): HisnSearchResult[] {
  const normalized = normalizeForSearch(query)
  if (normalized.length < 2) return []
  index ??= HISN_CHAPTERS.map((chapter) => ({
    chapter,
    title: normalizeForSearch(chapter.title),
    intro: normalizeForSearch(chapter.intro?.text ?? ''),
    entries: chapter.entries.map((entry) => ({ entry, text: normalizeForSearch(entry.text) })),
  }))
  const words = normalized.split(' ')
  const ranks: HisnSearchResult[][] = [[], [], [], []]
  for (const item of index) {
    if (words.every((word) => item.title.includes(word))) {
      const rank = item.title === normalized ? 0 : item.title.startsWith(normalized) ? 1 : 2
      ranks[rank].push({ chapter: item.chapter })
    } else {
      const match = item.entries.find(({ text }) => words.every((word) => text.includes(word)))
      if (match) ranks[3].push({ chapter: item.chapter, entry: match.entry })
      else if (words.every((word) => item.intro.includes(word)))
        ranks[3].push({ chapter: item.chapter })
    }
  }
  return ranks.flat()
}
