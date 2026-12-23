import { useEffect } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { TOAST_DURATION_MS } from './ToastProvider'

export function useAutoDismiss<T>(value: T | null, setValue: Dispatch<SetStateAction<T | null>>) {
  useEffect(() => {
    if (value === null) return
    const timer = setTimeout(() => setValue(null), TOAST_DURATION_MS)
    return () => clearTimeout(timer)
  }, [value, setValue])
}
