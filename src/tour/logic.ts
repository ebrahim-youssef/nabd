export const TOUR_SLIDE_COUNT = 6

export type TourState =
  | { status: 'available' }
  | { status: 'active'; slide: number }
  | { status: 'dismissed' }
  | { status: 'completed' }

export function parseTourState(value: string | null): TourState | null {
  if (value === null) return null
  try {
    const parsed: unknown = JSON.parse(value)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const state = parsed as Record<string, unknown>
    if (state.status === 'active') {
      if (
        typeof state.slide !== 'number' ||
        !Number.isInteger(state.slide) ||
        state.slide < 1 ||
        state.slide > TOUR_SLIDE_COUNT
      )
        return null
      return { status: 'active', slide: state.slide }
    }
    if (
      state.status === 'available' ||
      state.status === 'dismissed' ||
      state.status === 'completed'
    )
      return { status: state.status }
    return null
  } catch {
    return null
  }
}
