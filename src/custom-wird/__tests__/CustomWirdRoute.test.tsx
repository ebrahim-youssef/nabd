import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { BackHandler } from 'react-native'

import { requestPrayerReschedule } from '../../device/prayerAlarms'
import { CUSTOM_WIRD_COPY as COPY } from '../copy'
import { CustomWirdRoute } from '../CustomWirdRoute'
import { REVIEW_STEP, SMALLEST_WIRD } from '../logic'

let mockToday = '2027-01-01'
const mockReplace = jest.fn()
const mockShow = jest.fn()
const mockRepository = {
  readDraft: jest.fn(),
  saveDraft: jest.fn(),
  readCurrentChoices: jest.fn(),
  confirm: jest.fn(),
}

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), canGoBack: () => true, replace: mockReplace }),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}))
jest.mock('lucide-react-native', () => ({ ArrowRight: () => null, ChevronLeft: () => null }))
jest.mock('expo-sqlite', () => {
  const database = {}
  return { useSQLiteContext: () => database }
})
jest.mock('../../day-plan/WirdTodayProvider', () => ({ useWirdToday: () => mockToday }))
jest.mock('../../device/prayerAlarms', () => ({ requestPrayerReschedule: jest.fn() }))
jest.mock('../../observability/logger', () => ({ logger: { error: jest.fn() } }))
jest.mock('../../ui/ToastProvider', () => ({ useToast: () => ({ show: mockShow }) }))
jest.mock('../../wird/customWirdDb', () => ({ createCustomWirdRepository: () => mockRepository }))

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const lastDraft = () => mockRepository.saveDraft.mock.lastCall[0]

async function openWith(step: number, choices = SMALLEST_WIRD) {
  mockRepository.readDraft.mockResolvedValue({ step, choices })
  render(<CustomWirdRoute />)
  await screen.findByText(step === REVIEW_STEP ? COPY.reviewTitle : COPY.sections[step])
}

describe('custom wird questions', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockRepository.readDraft.mockResolvedValue(null)
    mockRepository.readCurrentChoices.mockResolvedValue(null)
    mockRepository.saveDraft.mockResolvedValue(undefined)
    mockRepository.confirm.mockResolvedValue({ ok: true, value: { created: true } })
  })

  it('walks the five sections to the review and saves the smallest wird', async () => {
    render(<CustomWirdRoute />)
    await screen.findByText(COPY.sections[0])
    for (let step = 1; step < COPY.sections.length; step += 1) {
      press(COPY.next)
      expect(screen.getByText(COPY.progress(step + 1, COPY.sections.length))).toBeTruthy()
    }
    press(COPY.toReview)
    press(COPY.confirm)
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/level'))
    expect(mockRepository.confirm).toHaveBeenCalledWith(
      SMALLEST_WIRD,
      '2027-01-01',
      expect.any(Number),
    )
    expect(requestPrayerReschedule).toHaveBeenCalledTimes(1)
    expect(mockShow).toHaveBeenCalledWith({ message: COPY.saved })
  })

  it('resumes a draft at its step and saves each change', async () => {
    await openWith(3)
    fireEvent.press(screen.getByText('الإثنين والخميس'))
    expect(lastDraft()).toEqual({ step: 3, choices: { ...SMALLEST_WIRD, fasting: 'mon-thu' } })
  })

  it('opens the review when a custom wird is already in use', async () => {
    mockRepository.readCurrentChoices.mockResolvedValue(SMALLEST_WIRD)
    render(<CustomWirdRoute />)
    expect(await screen.findByText(COPY.reviewTitle)).toBeTruthy()
  })

  it('returns to the review after one section is edited', async () => {
    await openWith(REVIEW_STEP)
    fireEvent.press(screen.getByText(COPY.sections[0]))
    fireEvent.press(screen.getByText('في جماعة'))
    press(COPY.toReview)
    expect(screen.getByText(COPY.reviewTitle)).toBeTruthy()
    expect(lastDraft().choices.congregation).toBe(true)
  })

  it('blocks the next step until a typed count is valid', async () => {
    await openWith(1)
    fireEvent.press(screen.getByText(COPY.adhkar.otherTarget))
    const input = screen.getByLabelText(COPY.adhkar.otherTargetLabel)
    expect(screen.getByRole('button', { name: COPY.next })).toBeDisabled()
    fireEvent.changeText(input, '999')
    expect(screen.getByRole('button', { name: COPY.next })).toBeDisabled()
    fireEvent.changeText(input, '١٠٠٠')
    expect(screen.getByRole('button', { name: COPY.next })).toBeEnabled()
    expect(lastDraft().choices.counterTarget).toBe(1000)
    fireEvent.changeText(input, '1500')
    expect(input.props.value).toBe('١٥٠٠')
  })

  it('drops the witr count when the night prayer is turned off', async () => {
    await openWith(2, { ...SMALLEST_WIRD, night: 'witr', witrRakahs: 3 })
    fireEvent.press(screen.getAllByText('لا')[1])
    expect(lastDraft().choices).toMatchObject({ night: 'none', witrRakahs: null })
    expect(screen.queryByText(COPY.night.witr)).toBeNull()
  })

  it('goes one step back with the phone button and leaves from the first step', async () => {
    const listen = jest.spyOn(BackHandler, 'addEventListener')
    await openWith(1)
    const pressPhoneBack = () => listen.mock.lastCall![1]({} as never)
    let handled: boolean | undefined
    act(() => {
      handled = pressPhoneBack()
    })
    expect(handled).toBe(true)
    expect(screen.getByText(COPY.sections[0])).toBeTruthy()
    expect(pressPhoneBack()).toBe(false)
    listen.mockRestore()
  })

  it('starts over and can undo it', async () => {
    const choices = { ...SMALLEST_WIRD, repentance: true }
    await openWith(REVIEW_STEP, choices)
    press(COPY.startOver)
    expect(lastDraft()).toEqual({ step: 0, choices: SMALLEST_WIRD })
    act(() => mockShow.mock.lastCall[0].onUndo())
    expect(screen.getByText(COPY.reviewTitle)).toBeTruthy()
    expect(lastDraft().choices).toEqual(choices)
  })

  it('keeps an answer given while the draft is read again', async () => {
    await openWith(0)
    let finishRead = (_draft: unknown) => {}
    mockRepository.readDraft.mockReturnValue(
      new Promise((resolve) => {
        finishRead = resolve
      }),
    )
    mockToday = '2027-01-02'
    screen.rerender(<CustomWirdRoute />)
    press(COPY.next)
    await act(async () => finishRead({ step: 0, choices: SMALLEST_WIRD }))
    expect(screen.getByText(COPY.sections[1])).toBeTruthy()
    mockToday = '2027-01-01'
  })

  it('saves no draft while the wird is being confirmed', async () => {
    let finishConfirm = (_result: unknown) => {}
    mockRepository.confirm.mockReturnValue(
      new Promise((resolve) => {
        finishConfirm = resolve
      }),
    )
    await openWith(REVIEW_STEP)
    press(COPY.confirm)
    fireEvent.press(screen.getByText(COPY.sections[0]))
    expect(mockRepository.saveDraft).not.toHaveBeenCalled()
    expect(screen.getByText(COPY.reviewTitle)).toBeTruthy()
    await act(async () => finishConfirm({ ok: true, value: { created: true } }))
    expect(mockReplace).toHaveBeenCalledWith('/level')
  })

  it('stays on the review when saving fails', async () => {
    mockRepository.confirm.mockResolvedValue({ ok: false, error: 'confirm_failed' })
    await openWith(REVIEW_STEP)
    press(COPY.confirm)
    await waitFor(() =>
      expect(mockShow).toHaveBeenCalledWith({ message: COPY.saveFailed, isAboveFooter: true }),
    )
    expect(mockReplace).not.toHaveBeenCalled()
  })

  it('offers another try when the answers cannot be read', async () => {
    mockRepository.readDraft.mockRejectedValueOnce(new Error('locked'))
    render(<CustomWirdRoute />)
    expect(await screen.findByText(COPY.loadFailed)).toBeTruthy()
    press(COPY.retry)
    expect(await screen.findByText(COPY.sections[0])).toBeTruthy()
  })
})
