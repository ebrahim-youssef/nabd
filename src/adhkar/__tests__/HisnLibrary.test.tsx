import { fireEvent, render, screen } from '@testing-library/react-native'
import { HISN_CHAPTERS } from '../../content/hisn'
import { HISN_GROUPS } from '../../content/hisn-groups'
import { dropRepeatedAllahMarks } from '../../shell/allahMarks'
import { HISN_COPY, formatAdhkarCount } from '../copy'
import { HisnLibrary } from '../HisnLibrary'
import { searchHisn } from '../hisn-search'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('lucide-react-native', () => ({
  ArrowRight: () => null,
  ChevronDown: () => null,
  ChevronLeft: () => null,
  ChevronUp: () => null,
  Search: () => null,
  X: () => null,
}))

describe('HisnLibrary', () => {
  it('opens one group at a time', () => {
    render(<HisnLibrary />)
    const first = HISN_GROUPS[0]
    const second = HISN_GROUPS[1]
    const chapter = HISN_CHAPTERS.find((item) => item.number === first.chapters[0])!
    expect(screen.queryByText(chapter.title)).toBeNull()
    fireEvent.press(screen.getByText(first.title))
    expect(screen.getByText(chapter.title)).toBeTruthy()
    fireEvent.press(screen.getByText(second.title))
    expect(screen.queryByText(chapter.title)).toBeNull()
  })

  it('searches titles and clears back to groups', () => {
    render(<HisnLibrary />)
    const chapter = HISN_CHAPTERS[0]
    fireEvent.changeText(screen.getByLabelText(HISN_COPY.searchLabel), chapter.title)
    expect(screen.getByText(formatAdhkarCount(chapter.entries.length))).toBeTruthy()
    fireEvent.press(screen.getByLabelText(HISN_COPY.clearSearch))
    expect(screen.getByText(HISN_GROUPS[0].title)).toBeTruthy()
  })

  it('shows an entry match and opens that entry', () => {
    const query = HISN_CHAPTERS[0].entries[0].text
    const result = searchHisn(query).find((item) => item.entry)!
    render(<HisnLibrary />)
    fireEvent.changeText(screen.getByLabelText(HISN_COPY.searchLabel), query)
    fireEvent.press(
      screen.getByText(dropRepeatedAllahMarks(result.entry!.text.replace(/\[\^\d+\]/g, ''))),
    )
    expect(mockPush).toHaveBeenCalledWith(
      `/adhkar/hisn/${result.chapter.number}?entry=${result.entry!.number}`,
    )
  })
  it('keeps groups for marks and announces empty results', () => {
    render(<HisnLibrary />)
    const input = screen.getByLabelText(HISN_COPY.searchLabel)
    fireEvent.changeText(input, '\u064e\u0650')
    expect(screen.getByText(HISN_GROUPS[0].title)).toBeTruthy()
    fireEvent.changeText(input, 'zzzzzzzzzz')
    expect(screen.getByText(HISN_COPY.noResults)).toBeTruthy()
  })
})
