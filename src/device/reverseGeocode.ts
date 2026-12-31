import { Location } from 'expo-location/next'

import type { Coords } from './types'

import { logger } from '../observability/logger'
import { PREFERENCE_KEYS } from '../preferences/db'

const COORDINATE_DECIMAL_PLACES = 2
export const REVERSE_GEOCODE_TIMEOUT_MS = 5_000

export type CityPreferenceStore = {
  read: (key: typeof PREFERENCE_KEYS.city) => Promise<string | null>
  write: (key: typeof PREFERENCE_KEYS.city, value: string, updatedAt: number) => Promise<void>
}

function cachedCity(value: string | null): string | null {
  const city = value?.trim()
  return city ? city : null
}

type CachedCity = { city: string | null; coordinatesKey: string | null }

// City and location key live in one row so a single write keeps them consistent. A plain string
// is an older cached city with no key: usable as a fallback, never as a cache hit.
function parseCachedCity(value: string | null): CachedCity {
  try {
    const parsed: unknown = JSON.parse(value ?? '')
    if (typeof parsed === 'object' && parsed !== null) {
      const { city, coordinatesKey } = parsed as Record<string, unknown>
      if (typeof city === 'string' && typeof coordinatesKey === 'string') {
        return { city: cachedCity(city), coordinatesKey }
      }
    }
  } catch {
    // Not JSON: fall through to the plain-string form.
  }
  return { city: cachedCity(value), coordinatesKey: null }
}

async function readCachedCity(preferences: CityPreferenceStore): Promise<CachedCity> {
  try {
    return parseCachedCity(await preferences.read(PREFERENCE_KEYS.city))
  } catch (cause: unknown) {
    logger.warn('Reverse geocode city cache read failed', { operation: 'read', error: cause })
    return { city: null, coordinatesKey: null }
  }
}

export async function resolveCityLabel(
  coordinates: Coords,
  countdownEnabled: boolean,
  preferences: CityPreferenceStore,
  updatedAt = Date.now(),
): Promise<string | null> {
  if (!countdownEnabled) return null

  const latitude = coordinates.latitude.toFixed(COORDINATE_DECIMAL_PLACES)
  const longitude = coordinates.longitude.toFixed(COORDINATE_DECIMAL_PLACES)
  const coordinatesKey = `${latitude},${longitude}`
  const { city: cached, coordinatesKey: cachedCoordinatesKey } = await readCachedCity(preferences)
  // ADR-0009 Amendment 1: look up a rounded location once per place, not on every sync.
  if (cached && cachedCoordinatesKey === coordinatesKey) return cached

  let timedOut = false
  let timeoutId: ReturnType<typeof setTimeout> | undefined

  const timeout = new Promise<never>((_resolve, reject) => {
    timeoutId = setTimeout(() => {
      timedOut = true
      reject(new Error('Reverse geocode request timed out'))
    }, REVERSE_GEOCODE_TIMEOUT_MS)
  })

  try {
    const addresses = await Promise.race([
      Location.reverseGeocode(
        { latitude: Number(latitude), longitude: Number(longitude) },
        { locale: 'ar' },
      ),
      timeout,
    ])
    const city = addresses.find((address) => address.city?.trim())?.city?.trim()
    if (!city) {
      logger.warn('Reverse geocode response did not contain a city', {
        reason: 'no-city',
      })
      return cached
    }

    try {
      await preferences.write(
        PREFERENCE_KEYS.city,
        JSON.stringify({ city, coordinatesKey }),
        updatedAt,
      )
    } catch (cause: unknown) {
      logger.warn('Reverse geocode city cache write failed', { operation: 'write', error: cause })
    }
    return city
  } catch {
    logger.warn('Reverse geocode request failed', {
      reason: timedOut ? 'timeout' : 'geocoder-failure',
    })
    return cached
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId)
  }
}
