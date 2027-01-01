import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { BackHandler } from 'react-native'

import { TOUR_COPY } from '../copy'
import { TOUR_SLIDE_COUNT } from '../logic'
import { TourDeck } from '../TourDeck'

jest.mock('lucide-react-native', () => {
  const MockIcon = () => null
  return {
    BookOpen: MockIcon,
    CalendarDays: MockIcon,
    ChevronDown: MockIcon,
    ChevronLeft: MockIcon,
    ChevronUp: MockIcon,
    Ellipsis: MockIcon,
    Home: MockIcon,
  }
})
jest.mock('nativewind', () => ({ useColorScheme: () => ({}) }))

function renderDeck(initialSlide = 1) {
  const onSlideChange = jest.fn()
  const onClose = jest.fn()
  render(<TourDeck initialSlide={initialSlide} onClose={onClose} onSlideChange={onSlideChange} />)
  return { onSlideChange, onClose }
}

const titleOf = (slide: number) => TOUR_COPY.slides[slide - 1].title

describe('TourDeck', () => {
  let pressBack: () => boolean | null | undefined

  beforeEach(() => {
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      pressBack = handler as typeof pressBack
      return { remove: jest.fn() } as never
    })
  })

  afterEach(() => jest.restoreAllMocks())

  it('has one text for every slide', () => {
    expect(TOUR_COPY.slides).toHaveLength(TOUR_SLIDE_COUNT)
  })

  it('walks through every slide and completes on the last one', () => {
    const { onSlideChange, onClose } = renderDeck()
    for (let slide = 1; slide < TOUR_SLIDE_COUNT; slide += 1) {
      expect(screen.getByText(titleOf(slide))).toBeTruthy()
      fireEvent.press(screen.getByText(TOUR_COPY.next))
      expect(onSlideChange).toHaveBeenLastCalledWith(slide + 1)
    }
    expect(screen.getByText(titleOf(TOUR_SLIDE_COUNT))).toBeTruthy()
    expect(screen.queryByTestId('tour-skip')).toBeNull()
    fireEvent.press(screen.getByText(TOUR_COPY.finish))
    expect(onClose).toHaveBeenCalledWith('completed')
  })

  it('goes back one slide and hides the previous button on the first', () => {
    const { onSlideChange } = renderDeck(2)
    fireEvent.press(screen.getByText(TOUR_COPY.previous))
    expect(onSlideChange).toHaveBeenCalledWith(1)
    expect(screen.queryByText(TOUR_COPY.previous)).toBeNull()
  })

  it('closes at once when skipped', () => {
    const { onClose } = renderDeck(3)
    fireEvent.press(screen.getByTestId('tour-skip'))
    expect(onClose).toHaveBeenCalledWith('dismissed')
  })

  it('uses the phone back button for the previous slide, then to leave', async () => {
    const { onSlideChange, onClose } = renderDeck(2)
    await act(async () => {
      expect(pressBack()).toBe(true)
    })
    expect(onSlideChange).toHaveBeenCalledWith(1)
    expect(onClose).not.toHaveBeenCalled()
    await act(async () => {
      pressBack()
    })
    expect(onClose).toHaveBeenCalledWith('dismissed')
  })
})
