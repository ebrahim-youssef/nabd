import { formatHadithSource, toArabicIndic } from '../format'

describe('toArabicIndic', () => {
  it('maps every western digit', () => {
    expect(toArabicIndic(1234567890)).toBe('١٢٣٤٥٦٧٨٩٠')
  })

  it('keeps non-digit characters (separators, signs)', () => {
    expect(toArabicIndic(-4.5)).toBe('-٤.٥')
  })

  it('handles zero', () => {
    expect(toArabicIndic(0)).toBe('٠')
  })
})

describe('formatHadithSource', () => {
  it('writes every volume and page pair the same way', () => {
    expect(formatHadithSource('مسلم، 1/ 414')).toBe('مسلم، ١/\u200F٤١٤')
    expect(formatHadithSource('الحاكم، 1/562')).toBe('الحاكم، ١/\u200F٥٦٢')
  })
})
