import { splitHisnText } from '../hisn-text'

describe('splitHisnText', () => {
  it('separates note markers without losing surrounding text', () => {
    expect(splitHisnText('a[^1]b[^12]c')).toEqual([
      { text: 'a' },
      { note: 1 },
      { text: 'b' },
      { note: 12 },
      { text: 'c' },
    ])
  })
})
