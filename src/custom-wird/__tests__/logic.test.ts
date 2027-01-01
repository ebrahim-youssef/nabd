import { CUSTOM_WIRD_COPY } from '../copy'
import { nightRakahsNote, SMALLEST_WIRD, summarizeSections } from '../logic'

describe('custom wird summary', () => {
  it('says so when a section adds nothing', () => {
    const summary = summarizeSections(SMALLEST_WIRD)
    expect(summary).toHaveLength(CUSTOM_WIRD_COPY.sections.length)
    expect(summary.slice(2)).toEqual(Array(3).fill(CUSTOM_WIRD_COPY.nothingAdded))
    expect(summary[1]).toContain('١٠ مرات')
  })

  it('splits eleven night rakahs between witr and qiyam', () => {
    const night = { ...SMALLEST_WIRD, night: 'witr-qiyam', witrRakahs: 3 } as const
    expect(summarizeSections(night)[2].split('\n')).toHaveLength(2)
    expect(nightRakahsNote(night)).toContain('٨')
  })

  it('leaves qiyam out when all eleven are witr', () => {
    const night = { ...SMALLEST_WIRD, night: 'witr-qiyam', witrRakahs: 11 } as const
    expect(summarizeSections(night)[2].split('\n')).toHaveLength(1)
    expect(nightRakahsNote(night)).toBe(CUSTOM_WIRD_COPY.night.allWitr)
  })

  it('gives no night note without a witr count', () => {
    expect(nightRakahsNote({ ...SMALLEST_WIRD, night: 'witr-qiyam' })).toBeNull()
  })
})
