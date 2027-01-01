import { ADHKAR_LIBRARY } from '../adhkar'
import { INTENTIONS_LIBRARY } from '../intentions'
import { WIRD_LEVELS } from '../levels'
import { NAV_ORDER, shellCopy } from '../../shell/copy'

describe('canonical Arabic content', () => {
  it('has stable unique level and adhkar identifiers', () => {
    expect(new Set(WIRD_LEVELS.map((level) => level.id)).size).toBe(WIRD_LEVELS.length)
    expect(new Set(ADHKAR_LIBRARY.map((category) => category.id)).size).toBe(ADHKAR_LIBRARY.length)
  })

  it('keeps every reference entry meaningful', () => {
    expect(
      ADHKAR_LIBRARY.every((category) =>
        category.items.every((item) => item.text && item.repeat > 0),
      ),
    ).toBe(true)
    expect(INTENTIONS_LIBRARY.every((entry) => entry.intentions.length > 0)).toBe(true)
  })

  it('keeps references complete and item identifiers unique', () => {
    const items = ADHKAR_LIBRARY.flatMap((category) => category.items)
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length)
    for (const item of items) {
      for (const value of [item.instruction, item.virtue, item.source, item.grade]) {
        if (value !== undefined) expect(value.trim()).not.toBe('')
      }
      if (item.virtue) expect(item.source?.trim()).toBeTruthy()
      expect(item.source ?? '').not.toContain('غير موثق')
      expect(item.source ?? '').not.toMatch(/(^|[^\d\s])\s*\/|\/\s*[^\d\s]/)
    }
  })
  it('exports the four shared shell navigation labels in order', () => {
    expect(NAV_ORDER).toEqual(['home', 'today', 'adhkar', 'more'])
    expect(NAV_ORDER.every((key) => shellCopy.nav[key].length > 0)).toBe(true)
  })
})
