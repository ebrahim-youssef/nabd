import { dropRepeatedAllahMarks } from '../allahMarks'

describe('dropRepeatedAllahMarks', () => {
  it.each([
    ['اللَّهُ أَكْبَرُ', 'اللهُ أَكْبَرُ'],
    ['الْحَمْدُ لِلَّهِ', 'الْحَمْدُ لِلهِ'],
    ['بِاللَّهِ، وَاللَّهُ', 'بِاللهِ، وَاللهُ'],
    ['«وَلِلَّهِ»', '«وَلِلهِ»'],
    ['يذكرون اللَّه تعالى', 'يذكرون الله تعالى'],
  ])('leaves the marks of %s to the font', (source, expected) => {
    expect(dropRepeatedAllahMarks(source)).toBe(expected)
  })

  it.each(['اللَّهُمَّ', 'وَهَلِّلْهُ', 'اللَّهْوِ', 'الله', 'الَّذِي'])('keeps %s as written', (source) => {
    expect(dropRepeatedAllahMarks(source)).toBe(source)
  })

  it('changes the strings in a list and keeps the other children', () => {
    expect(dropRepeatedAllahMarks(['اللَّهُ', 3, null])).toEqual(['اللهُ', 3, null])
  })
})
