import { fireEvent, render, screen } from '@testing-library/react-native'
import { Vibration } from 'react-native'

import type { AdhkarCategory } from '../../content/adhkar'
import { DAILY_ADHKAR_CATEGORY } from '../../content/daily-adhkar'
import { AdhkarReader } from '../AdhkarReader'
import { COPY } from '../copy'
import { computeDailyItemState } from '../logic'

const mockFlow = {
  state: { index: 0, count: 0, finished: false },
  tap: jest.fn(),
  restart: jest.fn(),
  markedInWird: false,
}
const mockReplace = jest.fn()
const mockDaily = {
  counts: {} as Record<string, number>,
  failedItems: {} as Record<string, boolean>,
  checklistItems: new Map<
    string,
    { id: string; label: string; kind: 'counter'; target: number; done: boolean }
  >(),
  isLoading: false,
  getItemState: (item: { id: string; repeat: number }) => {
    const linked = mockDaily.checklistItems.get(item.id)
    return computeDailyItemState(
      mockDaily.counts[item.id],
      linked?.target,
      linked?.done,
      item.repeat,
    )
  },
  tap: jest.fn(),
  reset: jest.fn(),
}

jest.mock('../useAdhkarFlow', () => ({ useAdhkarFlow: () => mockFlow }))
jest.mock('../useDailyAdhkarProgress', () => ({ useDailyAdhkarProgress: () => mockDaily }))
jest.mock('../../day-plan/WirdTodayProvider', () => ({ useWirdToday: () => '2026-09-20' }))
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, canGoBack: () => false }),
}))
jest.mock('lucide-react-native', () => ({
  ArrowRight: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
}))

const CATEGORY: AdhkarCategory = {
  id: 'morning',
  title: 'أذكار الصباح',
  items: [
    { id: 'a', text: 'الذكر الأول', repeat: 2, virtue: 'فضل الأول' },
    { id: 'b', text: 'الذكر الثاني', repeat: 1 },
    { id: 'c', text: 'الذكر الثالث', repeat: 1 },
  ],
}

const mockScrollTo = jest.fn()
jest.mock('../../shell/ScreenContainer', () => {
  const { createElement, Fragment, useImperativeHandle } = jest.requireActual('react')
  return {
    ScreenContainer: ({ children, footer, scrollRef }: Record<string, never>) => {
      useImperativeHandle(scrollRef, () => ({ scrollTo: mockScrollTo }))
      return createElement(Fragment, null, children, footer)
    },
  }
})

beforeEach(() => {
  mockFlow.state = { index: 0, count: 0, finished: false }
  mockFlow.markedInWird = false
  mockDaily.counts = {}
  mockDaily.failedItems = {}
  mockDaily.checklistItems.clear()
  jest.clearAllMocks()
})

it('counts card presses and accessibility increment actions', async () => {
  await render(<AdhkarReader category={CATEGORY} />)
  const card = screen.getByLabelText('عدّ')
  fireEvent.press(card)
  fireEvent(card, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
  expect(mockFlow.tap).toHaveBeenCalledTimes(2)
})

it('shows one count and allows the dhikr text to scale', async () => {
  mockFlow.state = { index: 0, count: 1, finished: false }
  await render(<AdhkarReader category={CATEGORY} />)
  expect(screen.getAllByText(/١ من ٢/)).toHaveLength(1)
  expect(screen.queryByText(/مطلوبة/)).toBeNull()
  expect(screen.getByText('الذكر الأول').props.allowFontScaling).toBe(true)
})

it('previews the next two dhikr', async () => {
  await render(<AdhkarReader category={CATEGORY} />)
  expect(screen.getByText('الذكر الثاني')).toBeTruthy()
  expect(screen.getByText('الذكر الثالث')).toBeTruthy()
})

it('vibrates at the target and displays the next saved flow item', async () => {
  mockFlow.tap.mockReturnValueOnce(true)
  mockFlow.state = { index: 0, count: 1, finished: false }
  const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
  const view = await render(<AdhkarReader category={CATEGORY} />)
  fireEvent.press(screen.getByLabelText('عدّ'))
  expect(vibrate).toHaveBeenCalled()
  mockFlow.state = { index: 1, count: 0, finished: false }
  view.rerender(<AdhkarReader category={CATEGORY} />)
  expect(screen.getByText('الذكر الثاني')).toBeTruthy()
  vibrate.mockRestore()
})

it('resumes the saved first unfinished dhikr and displays its reference progress', async () => {
  mockFlow.state = { index: 1, count: 0, finished: false }
  await render(<AdhkarReader category={CATEGORY} />)
  expect(screen.getByText('الذكر الثاني')).toBeTruthy()
  fireEvent.press(screen.getByText(/كل أذكار القسم/))
  expect(screen.getAllByTestId(/adhkar-reader-item-/)).toHaveLength(3)
  expect(screen.getByTestId('adhkar-reader-item-b')).toHaveTextContent('٠ من ١', { exact: false })
  expect(screen.getByText('فضل الأول')).toBeTruthy()
})

it('shows linked completion and supports back and restart', async () => {
  mockFlow.state = { index: 2, count: 1, finished: true }
  mockFlow.markedInWird = true
  await render(<AdhkarReader category={CATEGORY} />)
  expect(screen.getByText('وعُلّمت في وِردك تلقائيًا ✓')).toBeTruthy()
  fireEvent.press(screen.getByText(/كل أذكار القسم/))
  expect(screen.getAllByTestId(/adhkar-reader-item-/)).toHaveLength(3)
  fireEvent.press(screen.getByText('إعادة'))
  expect(mockFlow.restart).toHaveBeenCalled()
  fireEvent.press(screen.getByText('العودة إلى الأذكار'))
  expect(mockReplace).toHaveBeenCalledWith('/adhkar')
})

it('does not show the linked line for another set', async () => {
  mockFlow.state = { index: 2, count: 1, finished: true }
  mockFlow.markedInWird = true
  await render(<AdhkarReader category={{ ...CATEGORY, id: 'sleep' }} />)
  expect(screen.queryByText('وعُلّمت في وِردك تلقائيًا ✓')).toBeNull()
})

it('reads the daily set sequentially with its live wird target', async () => {
  const category = { ...CATEGORY, id: 'daily' }
  mockDaily.checklistItems.set('a', {
    id: 'a',
    label: 'أ',
    kind: 'counter',
    target: 5,
    done: false,
  })
  await render(<AdhkarReader category={category} />)
  expect(screen.getByLabelText('عدّ').props.accessibilityValue).toMatchObject({
    max: 5,
    now: 0,
  })
  fireEvent.press(screen.getByLabelText('عدّ'))
  expect(mockDaily.tap).toHaveBeenCalledWith(category.items[0], mockDaily.checklistItems.get('a'))
})

it('resumes daily at the first unfinished item and displays a failed completion', async () => {
  mockDaily.checklistItems.set('a', { id: 'a', label: 'أ', kind: 'counter', target: 2, done: true })
  mockDaily.failedItems.b = true
  await render(<AdhkarReader category={{ ...CATEGORY, id: 'daily' }} />)
  expect(screen.getByText('الذكر الثاني')).toBeTruthy()
  expect(screen.getByText('تعذّر الحفظ، اضغط مرة أخرى.')).toBeTruthy()
})

it('provides all five daily items in the sequential reader reference', async () => {
  await render(<AdhkarReader category={DAILY_ADHKAR_CATEGORY} />)
  fireEvent.press(screen.getByText(/كل أذكار القسم/))
  expect(screen.getAllByTestId(/adhkar-reader-item-/)).toHaveLength(5)
})

it('does not count when the reading text is pressed', async () => {
  await render(<AdhkarReader category={CATEGORY} />)
  fireEvent.press(screen.getByText('الذكر الأول'))
  expect(mockFlow.tap).not.toHaveBeenCalled()
})

it('renders dhikr details in reading order', async () => {
  const item = {
    ...CATEGORY.items[0],
    instruction: 'instruction',
    virtue: 'virtue',
    source: 'source',
    grade: 'grade',
  }
  await render(<AdhkarReader category={{ ...CATEGORY, items: [item] }} />)
  expect(screen.getByTestId('adhkar-reader-current')).toHaveTextContent(
    new RegExp(`${item.text}.*instruction.*${COPY.virtue}.*virtue.*source.*grade`),
  )
})

it('does not show the virtue label for a source alone', async () => {
  const item = { ...CATEGORY.items[1], source: 'source' }
  await render(<AdhkarReader category={{ ...CATEGORY, items: [item] }} />)
  expect(screen.getByText('source')).toBeTruthy()
  expect(screen.queryByText(COPY.virtue)).toBeNull()
})

it('returns to the top when the dhikr changes but not for a partial count', async () => {
  const view = await render(<AdhkarReader category={CATEGORY} />)
  mockScrollTo.mockClear()
  mockFlow.state = { index: 0, count: 1, finished: false }
  view.rerender(<AdhkarReader category={CATEGORY} />)
  expect(mockScrollTo).not.toHaveBeenCalled()
  mockFlow.state = { index: 1, count: 0, finished: false }
  view.rerender(<AdhkarReader category={CATEGORY} />)
  expect(mockScrollTo).toHaveBeenCalledWith({ y: 0, animated: false })
})

it('ignores extra fast taps right after finishing a dhikr', async () => {
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1_000)
  const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
  mockFlow.tap.mockReturnValueOnce(true)
  mockFlow.state = { index: 0, count: 1, finished: false }
  const view = await render(<AdhkarReader category={CATEGORY} />)
  fireEvent.press(screen.getByLabelText(COPY.readerCountLabel))
  expect(mockFlow.tap).toHaveBeenCalledTimes(1)

  mockFlow.state = { index: 1, count: 0, finished: false }
  await view.rerender(<AdhkarReader category={CATEGORY} />)
  clock.mockReturnValue(1_300)
  fireEvent.press(screen.getByLabelText(COPY.readerSaidOnceLabel))
  expect(mockFlow.tap).toHaveBeenCalledTimes(1)

  clock.mockReturnValue(1_400)
  fireEvent.press(screen.getByLabelText(COPY.readerSaidOnceLabel))
  expect(mockFlow.tap).toHaveBeenCalledTimes(2)
  clock.mockRestore()
  vibrate.mockRestore()
})

it('stops a burst of taps at the target even before the screen redraws', async () => {
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1_000)
  const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
  mockFlow.tap.mockReturnValueOnce(false).mockReturnValueOnce(true)
  await render(<AdhkarReader category={CATEGORY} />)
  const counter = screen.getByLabelText(COPY.readerCountLabel)
  fireEvent.press(counter)
  fireEvent.press(counter)
  fireEvent.press(counter)
  expect(mockFlow.tap).toHaveBeenCalledTimes(2)
  expect(vibrate).toHaveBeenCalledTimes(1)
  clock.mockRestore()
  vibrate.mockRestore()
})

it('does not pause or vibrate for taps the counter did not accept', async () => {
  const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
  mockFlow.tap.mockReturnValue(false)
  await render(<AdhkarReader category={CATEGORY} />)
  const counter = screen.getByLabelText(COPY.readerCountLabel)
  fireEvent.press(counter)
  fireEvent.press(counter)
  fireEvent.press(counter)
  expect(mockFlow.tap).toHaveBeenCalledTimes(3)
  expect(vibrate).not.toHaveBeenCalled()
  mockFlow.tap.mockReset()
  vibrate.mockRestore()
})

it('hides the next heading on the last dhikr', async () => {
  mockFlow.state = { index: 2, count: 0, finished: false }
  await render(<AdhkarReader category={CATEGORY} />)
  expect(screen.queryByText(COPY.readerNext)).toBeNull()
})

it('writes source numbers in Arabic digits', async () => {
  const item = { ...CATEGORY.items[1], source: 'مسلم، 4/2071' }
  await render(<AdhkarReader category={{ ...CATEGORY, items: [item] }} />)
  expect(screen.getByText('مسلم، ٤/\u200F٢٠٧١')).toBeTruthy()
})
