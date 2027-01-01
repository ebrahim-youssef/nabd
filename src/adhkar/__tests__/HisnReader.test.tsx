import { fireEvent, render, screen, within } from '@testing-library/react-native'
import { ScrollView } from 'react-native'
import { ADHKAR_LIBRARY } from '../../content/adhkar'
import { HISN_CHAPTERS } from '../../content/hisn'
import { toArabicIndic } from '../../lib/format'
import { dropRepeatedAllahMarks } from '../../shell/allahMarks'
import { HISN_COPY } from '../copy'
import { HisnReader } from '../HisnReader'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('lucide-react-native', () => ({ ArrowRight: () => null }))

describe('HisnReader', () => {
  it('renders every chapter without raw note markers', () => {
    for (const chapter of HISN_CHAPTERS) {
      const view = render(<HisnReader chapter={chapter} />)
      expect(view.getByText(dropRepeatedAllahMarks(chapter.title))).toBeTruthy()
      expect(JSON.stringify(view.toJSON())).not.toContain('[^')
      view.unmount()
    }
  })

  it('shows the intro and opens both linked sets', () => {
    const chapter = HISN_CHAPTERS.find((item) => item.number === 27)!
    render(<HisnReader chapter={chapter} />)
    expect(
      screen.getByText(dropRepeatedAllahMarks(chapter.intro!.text), { exact: false }),
    ).toBeTruthy()
    for (const id of ['morning', 'evening']) {
      const category = ADHKAR_LIBRARY.find((item) => item.id === id)!
      fireEvent.press(screen.getByText(HISN_COPY.openWithCounter(category.title)))
      expect(mockPush).toHaveBeenCalledWith(`/adhkar/${id}`)
    }
  })

  it('numbers each of several notes like its mark in the text', () => {
    const chapter = HISN_CHAPTERS[0]
    const entry =
      chapter.entries.find((item) => item.notes.length > 1) ?? HISN_CHAPTERS[39].entries[0]
    const owner = HISN_CHAPTERS.find((item) => item.entries.includes(entry))!
    render(<HisnReader chapter={owner} />)
    const card = within(screen.getByTestId(`hisn-entry-${entry.number}`))
    entry.notes.forEach((_, index) => {
      const mark = `[${toArabicIndic(index + 1)}]`
      expect(card.getByText(mark)).toBeTruthy()
      expect(card.getByText(new RegExp(`^\\[${toArabicIndic(index + 1)}\\] `))).toBeTruthy()
    })
  })

  it('scrolls once to the entry a search result names', () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {})
    const chapter = HISN_CHAPTERS[26]
    const target = chapter.entries[5].number
    render(<HisnReader chapter={chapter} entry={target} />)
    const layout = { nativeEvent: { layout: { y: 900 } } }
    fireEvent(screen.getByTestId(`hisn-entry-${target}`), 'layout', layout)
    fireEvent(screen.getByTestId(`hisn-entry-${target}`), 'layout', layout)
    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith({ y: 884, animated: false })
  })

  it('stays at the top when the entry belongs to another chapter', () => {
    render(<HisnReader chapter={HISN_CHAPTERS[0]} entry={267} />)
    for (const item of HISN_CHAPTERS[0].entries) {
      expect(screen.getByTestId(`hisn-entry-${item.number}`).props.onLayout).toBeUndefined()
    }
  })
})
