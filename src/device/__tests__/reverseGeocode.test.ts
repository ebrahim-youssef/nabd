import { Location } from 'expo-location/next'

import { logger } from '../../observability/logger'
import { PREFERENCE_KEYS } from '../../preferences/db'
import {
  resolveCityLabel,
  REVERSE_GEOCODE_TIMEOUT_MS,
  type CityPreferenceStore,
} from '../reverseGeocode'

jest.mock('expo-location/next', () => ({ Location: { reverseGeocode: jest.fn() } }))

const mockedReverseGeocode = jest.mocked(Location.reverseGeocode)
const COORDINATES = { latitude: 30.0444, longitude: 31.2357 }

function createStore(
  city: string | null = null,
  coordinatesKey: string | null = null,
): jest.Mocked<CityPreferenceStore> {
  const stored =
    city !== null && coordinatesKey !== null ? JSON.stringify({ city, coordinatesKey }) : city
  return {
    read: jest.fn().mockResolvedValue(stored),
    write: jest.fn().mockResolvedValue(undefined),
  }
}

function addresses(
  ...cities: (string | null)[]
): Awaited<ReturnType<typeof Location.reverseGeocode>> {
  return cities.map((city) => ({
    coordinates: COORDINATES,
    city,
    name: null,
    formattedAddress: null,
    country: null,
    isoCountryCode: null,
  }))
}

describe('reverse geocode city lookup', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(logger, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    jest.useRealTimers()
    jest.restoreAllMocks()
  })

  it('rounds coordinates to two decimals and caches a successful city', async () => {
    const store = createStore()
    mockedReverseGeocode.mockResolvedValue(addresses(' القاهرة '))
    await expect(resolveCityLabel(COORDINATES, true, store, 1234)).resolves.toBe('القاهرة')
    expect(mockedReverseGeocode).toHaveBeenCalledWith(
      { latitude: 30.04, longitude: 31.24 },
      { locale: 'ar' },
    )
    expect(store.write).toHaveBeenCalledWith(
      PREFERENCE_KEYS.city,
      JSON.stringify({ city: 'القاهرة', coordinatesKey: '30.04,31.24' }),
      1234,
    )
    expect(store.write).toHaveBeenCalledTimes(1)
  })

  it('returns the cached city without a request when the rounded location is unchanged', async () => {
    const store = createStore('القاهرة', '30.04,31.24')
    await expect(resolveCityLabel(COORDINATES, true, store, 1234)).resolves.toBe('القاهرة')
    expect(mockedReverseGeocode).not.toHaveBeenCalled()
    expect(store.write).not.toHaveBeenCalled()
  })

  it('looks the city up again after the location moves', async () => {
    const store = createStore('الإسكندرية', '31.20,29.92')
    mockedReverseGeocode.mockResolvedValue(addresses('القاهرة'))
    await expect(resolveCityLabel(COORDINATES, true, store, 1234)).resolves.toBe('القاهرة')
    expect(mockedReverseGeocode).toHaveBeenCalledTimes(1)
  })

  it('returns the cached city and logs when the request times out', async () => {
    jest.useFakeTimers()
    const store = createStore('الإسكندرية')
    let resolveRequest!: (value: Awaited<ReturnType<typeof Location.reverseGeocode>>) => void
    mockedReverseGeocode.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve
        }),
    )
    const result = resolveCityLabel(COORDINATES, true, store, 1234)
    await jest.advanceTimersByTimeAsync(REVERSE_GEOCODE_TIMEOUT_MS)
    await expect(result).resolves.toBe('الإسكندرية')
    expect(logger.warn).toHaveBeenCalledWith(expect.any(String), { reason: 'timeout' })
    resolveRequest(addresses('القاهرة'))
    await Promise.resolve()
    expect(store.write).not.toHaveBeenCalled()
  })

  it('returns the cached city and logs for rejection', async () => {
    const store = createStore('الجيزة')
    mockedReverseGeocode.mockRejectedValue(new Error('private native error'))
    await expect(resolveCityLabel(COORDINATES, true, store, 1234)).resolves.toBe('الجيزة')
    expect(logger.warn).toHaveBeenCalledWith(expect.any(String), { reason: 'geocoder-failure' })
  })

  it.each([[[]], [[null, '  ']]])(
    'returns the cached city when no address has a city',
    async (cities) => {
      const store = createStore('الجيزة')
      mockedReverseGeocode.mockResolvedValue(addresses(...cities))
      await expect(resolveCityLabel(COORDINATES, true, store, 1234)).resolves.toBe('الجيزة')
      expect(logger.warn).toHaveBeenCalledWith(expect.any(String), { reason: 'no-city' })
      expect(store.write).not.toHaveBeenCalled()
    },
  )

  it('ignores a rejection after the timeout', async () => {
    jest.useFakeTimers()
    const store = createStore('الجيزة')
    let rejectRequest!: (reason: Error) => void
    mockedReverseGeocode.mockImplementation(
      () =>
        new Promise((_resolve, reject) => {
          rejectRequest = reject
        }),
    )
    const result = resolveCityLabel(COORDINATES, true, store, 1234)
    await jest.advanceTimersByTimeAsync(REVERSE_GEOCODE_TIMEOUT_MS)
    await expect(result).resolves.toBe('الجيزة')
    rejectRequest(new Error('late failure'))
    await Promise.resolve()
    expect(store.write).not.toHaveBeenCalled()
    expect(logger.warn).toHaveBeenCalledTimes(1)
  })

  it('uses the first nonblank city from later addresses', async () => {
    mockedReverseGeocode.mockResolvedValue(addresses(null, '  ', ' القاهرة ', 'الجيزة'))
    await expect(resolveCityLabel(COORDINATES, true, createStore(), 1234)).resolves.toBe('القاهرة')
  })

  it('returns the city when the cache write fails', async () => {
    const store = createStore()
    store.write.mockRejectedValue(new Error('write failed'))
    mockedReverseGeocode.mockResolvedValue(addresses('القاهرة'))
    await expect(resolveCityLabel(COORDINATES, true, store, 1234)).resolves.toBe('القاهرة')
  })

  it('does not read the cache or call the network when countdown is disabled', async () => {
    const store = createStore('القاهرة')
    await expect(resolveCityLabel(COORDINATES, false, store, 1234)).resolves.toBeNull()
    expect(store.read).not.toHaveBeenCalled()
    expect(mockedReverseGeocode).not.toHaveBeenCalled()
  })

  it('never includes coordinates in diagnostic logs', async () => {
    mockedReverseGeocode.mockRejectedValue(
      new Error(`${COORDINATES.latitude},${COORDINATES.longitude}`),
    )
    await resolveCityLabel(COORDINATES, true, createStore(), 1234)
    const logText = JSON.stringify((logger.warn as jest.Mock).mock.calls)
    expect(logText).not.toContain(String(COORDINATES.latitude))
    expect(logText).not.toContain(String(COORDINATES.longitude))
    expect(logText).not.toContain('30.04')
    expect(logText).not.toContain('31.24')
  })
})
