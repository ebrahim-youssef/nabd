import { useRouter } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { View } from 'react-native'

import { logger } from '../observability/logger'
import { createTourRepository } from './db'
import type { TourState } from './logic'
import { TourDeck } from './TourDeck'

const FIRST_SLIDE = 1

export function TourRoute() {
  const router = useRouter()
  const database = useSQLiteContext()
  const repository = useMemo(() => createTourRepository(database), [database])
  const [initialSlide, setInitialSlide] = useState<number | null>(null)
  const isClosed = useRef(false)

  const save = useCallback(
    (state: TourState) => {
      // A failed write never holds the user here: the tour may only open once more next time.
      void repository.save(state, Date.now()).catch((cause: unknown) => {
        logger.error('Native tour state write failed', cause, { status: state.status })
      })
    },
    [repository],
  )

  useEffect(() => {
    let active = true
    void repository
      .read()
      .catch((cause: unknown) => {
        logger.error('Native tour state load failed', cause)
        return null
      })
      .then((state) => {
        if (!active) return
        const slide = state?.status === 'active' ? state.slide : FIRST_SLIDE
        setInitialSlide(slide)
        save({ status: 'active', slide })
      })
    return () => {
      active = false
    }
  }, [repository, save])

  const handleSlideChange = useCallback(
    (slide: number) => save({ status: 'active', slide }),
    [save],
  )
  const handleClose = useCallback(
    (status: 'dismissed' | 'completed') => {
      if (isClosed.current) return
      isClosed.current = true
      save({ status })
      if (router.canGoBack()) router.back()
      else router.replace('/')
    },
    [router, save],
  )

  if (initialSlide === null) return <View className="flex-1 bg-bg" />
  return (
    <TourDeck initialSlide={initialSlide} onClose={handleClose} onSlideChange={handleSlideChange} />
  )
}
