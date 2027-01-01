import { createHash } from 'node:crypto'

import { ADHKAR_LIBRARY } from '../adhkar'
import { HISN_CHAPTERS } from '../hisn'
import { HISN_GROUPS, HISN_READER_LINKS } from '../hisn-groups'

// Changes only when the book's text is generated again from the publisher's file (ADR-0026).
const BOOK_SHA256 = 'd767feb3812d4468c668aa06dab55c65132c5261293c5cbd19fd48623e2be00a'

const entries = HISN_CHAPTERS.flatMap((chapter) => chapter.entries)
const numbersTo = (last: number) => Array.from({ length: last }, (_, index) => index + 1)

describe('Hisn al-Muslim content', () => {
  it('has every chapter and entry of the book in order', () => {
    expect(HISN_CHAPTERS.map((chapter) => chapter.number)).toEqual(numbersTo(132))
    expect(entries.map((entry) => entry.number)).toEqual(numbersTo(267))
    expect(HISN_CHAPTERS.every((chapter) => chapter.entries.length > 0)).toBe(true)
  })

  it('keeps the text exactly as it was generated from the book', () => {
    const lines = [
      ...HISN_CHAPTERS.map((chapter) => chapter.title),
      ...HISN_CHAPTERS.flatMap((chapter) => [
        ...(chapter.intro ? [chapter.intro] : []),
        ...chapter.entries,
      ]).flatMap((entry) => [entry.text, ...entry.notes]),
    ]
    expect(createHash('sha256').update(lines.join('\n')).digest('hex')).toBe(BOOK_SHA256)
  })

  it('gives every entry its notes and marks each of several notes once', () => {
    for (const entry of entries) {
      expect(entry.notes.length).toBeGreaterThan(0)
      const marks = [...entry.text.matchAll(/\[\^(\d+)\]/g)].map((match) => Number(match[1]))
      expect(marks).toEqual(entry.notes.length > 1 ? numbersTo(entry.notes.length) : [])
    }
  })

  it('has no font symbols left from the Word file', () => {
    const text = entries.flatMap((entry) => [entry.text, ...entry.notes]).join('\n')
    expect(text).not.toMatch(/[×‘’%{}#|~\uFB50-\uFBB1\uE000-\uF8FF\uFFFD]|\^(?!\d+\])/)
  })

  it('puts every chapter in exactly one group', () => {
    const grouped = HISN_GROUPS.flatMap((group) => group.chapters)
    expect([...grouped].sort((first, second) => first - second)).toEqual(numbersTo(132))
  })

  it('links only to sets that exist', () => {
    const ids = ADHKAR_LIBRARY.map((category) => category.id)
    expect(Object.values(HISN_READER_LINKS).flat()).toEqual(
      expect.arrayContaining(['morning', 'evening']),
    )
    for (const id of Object.values(HISN_READER_LINKS).flat()) expect(ids).toContain(id)
  })
})
