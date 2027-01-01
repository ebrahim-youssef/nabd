import { Redirect, useLocalSearchParams } from 'expo-router'

import { HisnReader } from '../../../../src/adhkar/HisnReader'
import { HISN_CHAPTERS } from '../../../../src/content/hisn'

function parseNumber(value?: string | string[]): number | undefined {
  const text = Array.isArray(value) ? value[0] : value
  if (!text || !/^\d+$/.test(text)) return undefined
  const number = Number(text)
  return Number.isSafeInteger(number) ? number : undefined
}

export default function HisnChapterRoute() {
  const params = useLocalSearchParams<{ chapter?: string | string[]; entry?: string | string[] }>()
  const chapter = HISN_CHAPTERS.find((item) => item.number === parseNumber(params.chapter))
  if (!chapter) return <Redirect href="/adhkar/hisn" />
  const entry = parseNumber(params.entry)
  return <HisnReader key={`${chapter.number}-${entry}`} chapter={chapter} entry={entry} />
}
