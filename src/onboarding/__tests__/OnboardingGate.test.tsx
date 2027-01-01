import { WIRD_LEVELS } from '../../content/levels'
import { DEFAULT_NOTIFICATION_PREFS } from '../../device/logic'
import { COPY as ONBOARDING_COPY, QUESTIONS } from '../copy'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useSQLiteContext } from 'expo-sqlite'

import { deviceCopy } from '../../device/copy'
import { useBatteryOptimization } from '../../device/useBatteryOptimization'
import { useLocationCapability } from '../../device/useLocationCapability'
import { useNotificationSettings } from '../../device/useNotificationSettings'
import { requestPrayerReschedule } from '../../device/prayerAlarms'
import { OnboardingGate } from '../OnboardingGate'
import { NATIVE_ONBOARDING_COPY } from '../copy'
import type { OnboardingDatabase } from '../db'
import { PowerStep } from '../PowerStep'

jest.mock('expo-sqlite', () => ({ useSQLiteContext: jest.fn() }))
jest.mock('lucide-react-native', () => ({
  ArrowRight: () => null,
  ChevronLeft: () => null,
  ShieldCheck: () => null,
  TriangleAlert: () => null,
}))
jest.mock('../../day-plan/WirdTodayProvider', () => ({ useWirdToday: () => '2026-08-10' }))
jest.mock('expo-router', () => ({
  useFocusEffect: jest.fn(),
  useRouter: () => ({ push: jest.fn() }),
}))
jest.mock('../../device/useBatteryOptimization', () => ({
  useBatteryOptimization: jest.fn(),
}))
jest.mock('../../device/useLocationCapability', () => ({
  useLocationCapability: jest.fn(),
}))
jest.mock('../../device/useNotificationSettings', () => ({
  useNotificationSettings: jest.fn(),
}))
jest.mock('../../device/prayerAlarms', () => ({ requestPrayerReschedule: jest.fn() }))
jest.mock('nativewind', () => ({ useColorScheme: () => ({}) }))

const mockedUseSQLiteContext = useSQLiteContext as jest.MockedFunction<typeof useSQLiteContext>
const mockedUseBatteryOptimization = useBatteryOptimization as jest.MockedFunction<
  typeof useBatteryOptimization
>
const mockedUseLocationCapability = useLocationCapability as jest.MockedFunction<
  typeof useLocationCapability
>
const mockedUseNotificationSettings = useNotificationSettings as jest.MockedFunction<
  typeof useNotificationSettings
>
const mockedRequestPrayerReschedule = requestPrayerReschedule as jest.MockedFunction<
  typeof requestPrayerReschedule
>
const FIXED_DATE = new Date(2026, 7, 10, 0, 30)
const NOW = () => FIXED_DATE

type StateRow = {
  answers_json: string
  selected_level_id: string
  completed_at: number
  effective_from: string
  wird_version_id: string
}
type VersionRow = {
  id: string
  effective_from: string
  definition_json: string
  created_at: number
}

function createPersistedDatabase() {
  let state: StateRow | null = null
  const versions = new Map<string, VersionRow>()
  const database: OnboardingDatabase = {
    getFirstAsync: async <T,>(source: string, ...parameters: (string | number | null)[]) => {
      if (source.includes('onboarding_state')) return state as T | null
      if (source.includes('LIMIT 1')) return ([...versions.values()][0] ?? null) as T | null
      return (versions.get(String(parameters[0])) ?? null) as T | null
    },
    runAsync: jest.fn(
      async (source: string, ...parameters: (string | number | null)[]): Promise<unknown> => {
        if (source.includes('INSERT INTO wird_versions')) {
          versions.set(String(parameters[0]), {
            id: String(parameters[0]),
            effective_from: String(parameters[1]),
            definition_json: String(parameters[2]),
            created_at: Number(parameters[3]),
          })
        }
        if (source.includes('INSERT INTO onboarding_state')) {
          state = {
            answers_json: String(parameters[1]),
            selected_level_id: String(parameters[2]),
            completed_at: Number(parameters[3]),
            effective_from: String(parameters[4]),
            wird_version_id: String(parameters[5]),
          }
        }
        return undefined
      },
    ),
    withExclusiveTransactionAsync: async (task) => task(database),
  }
  return { database, state: () => state }
}

async function renderGate(database: OnboardingDatabase) {
  mockedUseSQLiteContext.mockReturnValue(database as never)
  return render(<OnboardingGate now={NOW} />)
}

async function reachPermissions(database: OnboardingDatabase) {
  const view = await renderGate(database)
  await waitFor(() => expect(screen.getByTestId('onboarding-welcome')).toBeTruthy(), {
    timeout: 5000,
  })
  await fireEvent.press(screen.getByTestId('onboarding-begin'))
  for (const question of QUESTIONS) {
    await fireEvent.press(screen.getByText(question.options[0].label))
  }
  await screen.findByTestId('onboarding-level')
  await fireEvent.press(screen.getByText(WIRD_LEVELS[0].title))
  await fireEvent.press(screen.getByTestId('onboarding-confirm'))
  await screen.findByTestId('onboarding-permissions')
  return view
}

describe('OnboardingGate', () => {
  beforeEach(() => {
    mockedUseNotificationSettings.mockClear()
    mockedRequestPrayerReschedule.mockReset()
    mockedUseBatteryOptimization.mockReturnValue({
      status: 'optimized',
      request: jest.fn(),
    })
    mockedUseLocationCapability.mockReturnValue({
      permission: 'undetermined',
      status: {
        state: 'ready',
        message: deviceCopy.location.ready,
        action: null,
      },
      coordinates: { latitude: 30, longitude: 31 },
      hasReadCache: true,
      isRefreshing: false,
      refresh: jest.fn(),
      runAction: jest.fn(),
    })
    mockedUseNotificationSettings.mockReturnValue({
      permission: 'undetermined',
      prefs: { ...DEFAULT_NOTIFICATION_PREFS },
      silentMode: false,
      hasCoordinates: true,
      notificationStatus: {
        state: 'permission-required',
        message: deviceCopy.notifications.permissionRequired,
        action: {
          type: 'request-notification-permission',
          label: deviceCopy.actions.requestNotificationPermission,
        },
      },
      exactAlarmStatus: { state: 'not-required', message: '', action: null },
      isPending: jest.fn(() => false),
      setEnabled: jest.fn(),
      setMoment: jest.fn(),
      setSilentMode: jest.fn(),
      runAction: jest.fn(),
    })
  })

  it('advances one question at a time and back retains answers', async () => {
    await renderGate(createPersistedDatabase().database)
    await waitFor(() => expect(screen.getByTestId('onboarding-welcome')).toBeTruthy(), {
      timeout: 5000,
    })
    fireEvent.press(screen.getByTestId('onboarding-begin'))
    expect(screen.getByTestId('onboarding-dots')).toBeTruthy()
    expect(screen.getByText(QUESTIONS[0].prompt)).toBeTruthy()
    expect(screen.queryByText(QUESTIONS[1].prompt)).toBeNull()
    fireEvent.press(screen.getByText(QUESTIONS[0].options[0].label))
    expect(screen.getByText(QUESTIONS[1].prompt)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'رجوع' })).toBeTruthy()
    fireEvent.press(screen.getByTestId('onboarding-back'))
    expect(
      screen.getByRole('radio', { name: QUESTIONS[0].options[0].label }).props.accessibilityState
        .checked,
    ).toBe(true)
  })

  it('shows the recommended level first and allows another selection', async () => {
    await renderGate(createPersistedDatabase().database)
    await waitFor(() => expect(screen.getByTestId('onboarding-welcome')).toBeTruthy(), {
      timeout: 5000,
    })
    fireEvent.press(screen.getByTestId('onboarding-begin'))
    for (const question of QUESTIONS) fireEvent.press(screen.getByText(question.options[0].label))
    expect(screen.getAllByRole('radio')[0]).toHaveTextContent('مقترح', { exact: false })
    fireEvent.press(screen.getAllByRole('radio')[1])
    expect(screen.getAllByRole('radio')[1].props.accessibilityState.checked).toBe(true)
  })

  it('renders retryable error and complete welcome content', async () => {
    const loadingDatabase: OnboardingDatabase = {
      getFirstAsync: jest.fn(async () => null),
      runAsync: jest.fn(),
      withExclusiveTransactionAsync: jest.fn(),
    }
    const view = await renderGate(loadingDatabase)
    await waitFor(() => expect(screen.getByTestId('onboarding-welcome')).toBeTruthy(), {
      timeout: 5000,
    })
    for (const point of ONBOARDING_COPY.welcomePoints) {
      expect(screen.getByText(point)).toBeTruthy()
    }
    view.unmount()

    const failingDatabase: OnboardingDatabase = {
      ...loadingDatabase,
      getFirstAsync: jest.fn(async () => Promise.reject(new Error('SQLite unavailable'))),
    }
    await renderGate(failingDatabase)
    await screen.findByTestId('gate-error')
    expect(screen.getByRole('button', { name: 'إعادة المحاولة' })).toBeTruthy()
  })

  it('offers both choices on the welcome screen', async () => {
    const view = await renderGate(createPersistedDatabase().database)

    await waitFor(() => expect(screen.getByTestId('onboarding-welcome')).toBeTruthy(), {
      timeout: 5000,
    })
    expect(screen.getAllByRole('button')).toHaveLength(2)
    expect(screen.getByTestId('onboarding-skip')).toBeTruthy()
    expect(screen.getByTestId('onboarding-begin')).toBeTruthy()

    view.unmount()
  })

  it('starts at home once without the permission step', async () => {
    const persisted = createPersistedDatabase()
    await renderGate(persisted.database)
    await screen.findByTestId('onboarding-skip')
    const button = screen.getByTestId('onboarding-skip')
    fireEvent.press(button)
    fireEvent.press(button)
    await screen.findByTestId('home-shell')
    expect(persisted.state()).toMatchObject({
      answers_json: '{"kind":"skipped"}',
      selected_level_id: 'level-1',
    })
    expect(persisted.database.runAsync).toHaveBeenCalledTimes(3)
    expect(mockedUseNotificationSettings).not.toHaveBeenCalled()
  })

  it('completes the reference questionnaire, permits a manual level, and restores after remount', async () => {
    const persisted = createPersistedDatabase()
    const firstMount = await renderGate(persisted.database)
    await waitFor(() => expect(screen.getByTestId('onboarding-welcome')).toBeTruthy(), {
      timeout: 5000,
    })
    await fireEvent.press(screen.getByTestId('onboarding-begin'))

    expect(screen.getAllByRole('radio')).toHaveLength(QUESTIONS[0].options.length)
    for (const question of QUESTIONS) {
      await fireEvent.press(screen.getByText(question.options[0].label))
    }

    await screen.findByTestId('onboarding-level')
    await fireEvent.press(screen.getByText(WIRD_LEVELS[0].title))
    expect(
      screen.getByRole('radio', { name: new RegExp(WIRD_LEVELS[0].title) }).props.accessibilityState
        .checked,
    ).toBe(true)
    await fireEvent.press(screen.getByTestId('onboarding-confirm'))
    expect(screen.getByTestId('onboarding-permissions')).toBeTruthy()
    expect(persisted.database.runAsync).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('onboarding-permissions-continue'))
    await screen.findByTestId('onboarding-power')
    await fireEvent.press(screen.getByTestId('onboarding-finish'))

    await screen.findByTestId('home-shell')
    expect(screen.getByText('نية اليوم')).toBeTruthy()
    expect(persisted.database.runAsync).toHaveBeenCalledTimes(3)
    expect(persisted.state()?.effective_from).toBe('2026-08-10')
    expect(mockedRequestPrayerReschedule).toHaveBeenCalledTimes(1)

    firstMount.unmount()
    await renderGate(persisted.database)
    await waitFor(() => expect(screen.getByTestId('home-shell')).toBeTruthy())
    expect(screen.getByText('نية اليوم')).toBeTruthy()
  })

  it('shows permissions before the optimized battery step', async () => {
    const persisted = createPersistedDatabase()
    const view = await renderGate(persisted.database)
    await waitFor(() => expect(screen.getByTestId('onboarding-welcome')).toBeTruthy(), {
      timeout: 5000,
    })
    await fireEvent.press(screen.getByTestId('onboarding-begin'))
    for (const question of QUESTIONS) {
      await fireEvent.press(screen.getByText(question.options[0].label))
    }
    await screen.findByTestId('onboarding-level')
    await fireEvent.press(screen.getByText(WIRD_LEVELS[0].title))
    await fireEvent.press(screen.getByTestId('onboarding-confirm'))

    expect(screen.getByTestId('onboarding-permissions')).toBeTruthy()
    expect(screen.queryByTestId('onboarding-power')).toBeNull()
    await fireEvent.press(screen.getByTestId('onboarding-permissions-continue'))
    expect(screen.getByTestId('onboarding-power')).toBeTruthy()

    view.unmount()
  })

  it.each(['exempt', 'unsupported'] as const)(
    'skips the power step when battery optimization is %s',
    async (status) => {
      mockedUseBatteryOptimization.mockReturnValue({ status, request: jest.fn() })
      const persisted = createPersistedDatabase()
      const view = await reachPermissions(persisted.database)

      expect(screen.getByRole('button', { name: ONBOARDING_COPY.confirm })).toBeTruthy()
      await fireEvent.press(screen.getByTestId('onboarding-permissions-continue'))
      await screen.findByTestId('home-shell')
      expect(screen.queryByTestId('onboarding-power')).toBeNull()
      expect(persisted.database.runAsync).toHaveBeenCalledTimes(3)

      view.unmount()
    },
  )

  it('finishes after the requested battery exemption is granted', async () => {
    const request = jest.fn()
    let batteryStatus: 'optimized' | 'exempt' = 'optimized'
    mockedUseBatteryOptimization.mockImplementation(() => ({ status: batteryStatus, request }))
    const persisted = createPersistedDatabase()
    const view = await reachPermissions(persisted.database)

    await fireEvent.press(screen.getByTestId('onboarding-permissions-continue'))
    await screen.findByTestId('onboarding-power')
    expect(screen.getByTestId('onboarding-power-enable')).toBeTruthy()
    expect(screen.queryByTestId('onboarding-power-protected')).toBeNull()

    await fireEvent.press(screen.getByTestId('onboarding-power-enable'))
    expect(request).toHaveBeenCalledTimes(1)
    batteryStatus = 'exempt'
    await view.rerender(<OnboardingGate now={NOW} />)
    await screen.findByTestId('home-shell')
    expect(persisted.database.runAsync).toHaveBeenCalledTimes(3)

    view.unmount()
  })

  it('shows the granted location state without a request button', async () => {
    const view = await reachPermissions(createPersistedDatabase().database)

    expect(screen.getByText(ONBOARDING_COPY.locationGranted)).toBeTruthy()
    expect(screen.queryByTestId('onboarding-location')).toBeNull()

    view.unmount()
  })

  it('does not show a location error before the permission request', async () => {
    mockedUseLocationCapability.mockReturnValue({
      permission: 'undetermined',
      status: {
        state: 'permission-required',
        message: deviceCopy.location.permissionRequired,
        action: { type: 'retry-location', label: ONBOARDING_COPY.locationButton },
      },
      coordinates: null,
      isRefreshing: false,
      refresh: jest.fn(),
      runAction: jest.fn(),
    } as never)
    const view = await reachPermissions(createPersistedDatabase().database)

    expect(screen.getByTestId('onboarding-location')).toBeTruthy()
    expect(screen.queryByTestId('onboarding-location-message')).toBeNull()

    view.unmount()
  })

  it('keeps the location denied message while the permission can still be requested', async () => {
    const runAction = jest.fn()
    mockedUseLocationCapability.mockReturnValue({
      permission: 'denied',
      status: {
        state: 'permission-required',
        message: deviceCopy.location.permissionRequired,
        action: { type: 'retry-location', label: ONBOARDING_COPY.locationButton },
      },
      coordinates: null,
      isRefreshing: false,
      refresh: jest.fn(),
      runAction,
    } as never)
    const view = await reachPermissions(createPersistedDatabase().database)

    expect(screen.getByText(deviceCopy.location.permissionRequired)).toBeTruthy()
    await fireEvent.press(screen.getByTestId('onboarding-location'))
    expect(runAction).toHaveBeenCalledTimes(1)

    view.unmount()
  })

  it.each([
    ['settings-required', deviceCopy.location.settingsRequired, deviceCopy.actions.openAppSettings],
    ['gps-disabled', deviceCopy.location.gpsDisabled, deviceCopy.actions.openLocationSettings],
  ] as const)('renders the actionable location state %s', async (state, message, actionLabel) => {
    const runAction = jest.fn()
    mockedUseLocationCapability.mockReturnValue({
      permission: state === 'settings-required' ? 'blocked' : 'granted',
      status: {
        state,
        message,
        action: {
          type: state === 'settings-required' ? 'open-app-settings' : 'open-location-settings',
          label: actionLabel,
        },
      },
      coordinates: null,
      isRefreshing: false,
      refresh: jest.fn(),
      runAction,
    } as never)
    const view = await reachPermissions(createPersistedDatabase().database)

    expect(screen.getByText(message)).toBeTruthy()
    await fireEvent.press(screen.getByTestId('onboarding-location'))
    expect(runAction).toHaveBeenCalledTimes(1)

    view.unmount()
  })

  it('keeps a retryable denied notification permission enabled before a request', async () => {
    const setEnabled = jest.fn()
    mockedUseNotificationSettings.mockReturnValue({
      permission: 'denied',
      prefs: { ...DEFAULT_NOTIFICATION_PREFS, enabled: false },
      silentMode: false,
      hasCoordinates: true,
      notificationStatus: {
        state: 'permission-required',
        message: deviceCopy.notifications.permissionRequired,
        action: {
          type: 'request-notification-permission',
          label: deviceCopy.actions.requestNotificationPermission,
        },
      },
      exactAlarmStatus: { state: 'not-required', message: '', action: null },
      isPending: jest.fn(() => false),
      setEnabled,
      setMoment: jest.fn(),
      setSilentMode: jest.fn(),
      runAction: jest.fn(),
    })
    const view = await reachPermissions(createPersistedDatabase().database)

    expect(screen.getByTestId('onboarding-notifications').props.disabled).toBe(false)
    expect(screen.queryByTestId('onboarding-notifications-denied')).toBeNull()
    await act(async () => {
      await fireEvent(screen.getByTestId('onboarding-notifications'), 'valueChange', true)
    })
    expect(setEnabled).toHaveBeenCalledWith(true)

    view.unmount()
  })

  it('shows the notification denial message after a request is denied', async () => {
    const setEnabled = jest.fn().mockResolvedValue('denied')
    mockedUseNotificationSettings.mockReturnValue({
      permission: 'denied',
      prefs: { ...DEFAULT_NOTIFICATION_PREFS, enabled: false },
      silentMode: false,
      hasCoordinates: true,
      notificationStatus: {
        state: 'permission-required',
        message: deviceCopy.notifications.permissionRequired,
        action: {
          type: 'request-notification-permission',
          label: deviceCopy.actions.requestNotificationPermission,
        },
      },
      exactAlarmStatus: { state: 'not-required', message: '', action: null },
      isPending: jest.fn(() => false),
      setEnabled,
      setMoment: jest.fn(),
      setSilentMode: jest.fn(),
      runAction: jest.fn(),
    })
    const view = await reachPermissions(createPersistedDatabase().database)

    expect(screen.queryByTestId('onboarding-notifications-denied')).toBeNull()
    await act(async () => {
      await fireEvent(screen.getByTestId('onboarding-notifications'), 'valueChange', true)
    })

    expect(setEnabled).toHaveBeenCalledWith(true)
    expect(screen.getByTestId('onboarding-notifications-denied')).toHaveTextContent(
      NATIVE_ONBOARDING_COPY.notificationsDenied,
    )
    expect(screen.getByTestId('onboarding-notifications').props.disabled).toBe(false)

    view.unmount()
  })

  it('keeps notification moment defaults without showing their controls', async () => {
    const setMoment = jest.fn()
    const prefs = { ...DEFAULT_NOTIFICATION_PREFS, enabled: true }
    mockedUseNotificationSettings.mockReturnValue({
      permission: 'granted',
      prefs,
      silentMode: false,
      hasCoordinates: true,
      notificationStatus: { state: 'ready', message: deviceCopy.notifications.ready, action: null },
      exactAlarmStatus: { state: 'not-required', message: '', action: null },
      isPending: jest.fn(() => false),
      setEnabled: jest.fn(),
      setMoment,
      setSilentMode: jest.fn(),
      runAction: jest.fn(),
    })
    const view = await reachPermissions(createPersistedDatabase().database)

    expect(screen.queryByTestId('onboarding-notification-moments')).toBeNull()
    await fireEvent.press(screen.getByTestId('onboarding-permissions-continue'))
    await fireEvent.press(screen.getByTestId('onboarding-finish'))
    await screen.findByTestId('home-shell')
    expect(setMoment).not.toHaveBeenCalled()
    expect(prefs).toEqual({ ...DEFAULT_NOTIFICATION_PREFS, enabled: true })

    view.unmount()
  })

  it('enables notifications after a denied retry grants permission', async () => {
    const runAction = jest.fn()
    let rerender: ReturnType<typeof render>['rerender'] | undefined
    const deniedNotifications = {
      permission: 'denied' as 'denied' | 'granted',
      prefs: { ...DEFAULT_NOTIFICATION_PREFS, enabled: false },
      silentMode: false,
      hasCoordinates: true,
      notificationStatus: {
        state: 'permission-required' as const,
        message: deviceCopy.notifications.permissionRequired,
        action: {
          type: 'request-notification-permission' as const,
          label: deviceCopy.actions.requestNotificationPermission,
        },
      },
      exactAlarmStatus: { state: 'not-required' as const, message: '', action: null },
      isPending: jest.fn(() => false),
      setEnabled: jest.fn(async (value: boolean) => {
        if (!value) return null
        deniedNotifications.permission = 'granted'
        deniedNotifications.prefs.enabled = true
        rerender?.(<OnboardingGate now={NOW} />)
        return 'granted'
      }),
      setMoment: jest.fn(),
      setSilentMode: jest.fn(),
      runAction,
    }
    mockedUseBatteryOptimization.mockReturnValue({ status: 'exempt', request: jest.fn() })
    mockedUseNotificationSettings.mockReturnValue(deniedNotifications)
    const persisted = createPersistedDatabase()
    const view = await reachPermissions(persisted.database)
    rerender = view.rerender

    expect(screen.queryByTestId('onboarding-notifications-denied')).toBeNull()
    expect(screen.getByTestId('onboarding-notifications').props.disabled).toBe(false)
    expect(screen.getByTestId('onboarding-notifications').props.accessibilityState.disabled).toBe(
      false,
    )
    await fireEvent(screen.getByTestId('onboarding-notifications'), 'valueChange', true)
    expect(deniedNotifications.setEnabled).toHaveBeenCalledWith(true)
    expect(runAction).not.toHaveBeenCalled()
    expect(deniedNotifications.permission).toBe('granted')
    expect(deniedNotifications.prefs.enabled).toBe(true)
    expect(screen.queryByTestId('onboarding-notification-moments')).toBeNull()
    expect(screen.getAllByRole('switch')).toHaveLength(1)

    view.unmount()
  })

  it('shows neither a power action nor a protected message when battery optimization is unsupported', async () => {
    const view = await render(
      <PowerStep status="unsupported" onRequest={jest.fn()} onFinish={jest.fn()} />,
    )

    expect(screen.queryByTestId('onboarding-power-enable')).toBeNull()
    expect(screen.queryByTestId('onboarding-power-protected')).toBeNull()
    expect(screen.getByTestId('onboarding-finish')).toBeTruthy()

    view.unmount()
  })

  it('routes blocked notifications to app settings', async () => {
    const runAction = jest.fn()
    mockedUseNotificationSettings.mockReturnValue({
      permission: 'blocked',
      prefs: { ...DEFAULT_NOTIFICATION_PREFS, enabled: false },
      silentMode: false,
      hasCoordinates: true,
      notificationStatus: {
        state: 'settings-required',
        message: deviceCopy.notifications.settingsRequired,
        action: {
          type: 'open-app-settings',
          label: deviceCopy.actions.openAppSettings,
        },
      },
      exactAlarmStatus: { state: 'not-required', message: '', action: null },
      isPending: jest.fn(() => false),
      setEnabled: jest.fn(),
      setMoment: jest.fn(),
      setSilentMode: jest.fn(),
      runAction,
    })
    const view = await reachPermissions(createPersistedDatabase().database)

    expect(screen.getByTestId('onboarding-notifications').props.disabled).toBe(true)
    expect(screen.getByTestId('onboarding-notifications').props.accessibilityState.disabled).toBe(
      true,
    )
    await fireEvent.press(screen.getByTestId('onboarding-notifications-settings'))
    expect(runAction).toHaveBeenCalledWith('open-app-settings')

    view.unmount()
  })
})
