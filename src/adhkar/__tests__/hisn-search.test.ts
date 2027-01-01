import { HISN_CHAPTERS } from '../../content/hisn'
import { normalizeForSearch, searchHisn } from '../hisn-search'

describe('Hisn search', () => {
  it('folds composed and decomposed alef and strips marks', () => {
    expect(normalizeForSearch('\u0623\u064e')).toBe(normalizeForSearch('\u0627\u0654'))
  })

  it('ignores note marks and converts Arabic digits', () => {
    expect(normalizeForSearch('[^2] \u0661\u0662')).toBe('12')
  })

  it('rejects short and marks-only queries', () => {
    expect(searchHisn('\u064e\u0651')).toEqual([])
    expect(searchHisn('1')).toEqual([])
  })

  it('finds a chapter by its title with or without marks', () => {
    const title = HISN_CHAPTERS[0].title
    expect(searchHisn(title)[0].chapter.number).toBe(HISN_CHAPTERS[0].number)
    expect(searchHisn(normalizeForSearch(title))[0].chapter.number).toBe(HISN_CHAPTERS[0].number)
  })

  it('opens a chapter at its top when only its introduction matches', () => {
    const chapter = HISN_CHAPTERS.find((item) => item.intro)!
    const match = searchHisn(chapter.intro!.text).find((item) => item.chapter === chapter)
    expect(match).toEqual({ chapter })
  })
})
