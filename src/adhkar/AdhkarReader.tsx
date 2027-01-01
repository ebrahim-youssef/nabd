import { useRouter } from 'expo-router'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Pressable, Vibration, View, type ScrollViewInstance } from 'react-native'

import type { AdhkarCategory, Dhikr } from '../content/adhkar'
import { useWirdToday } from '../day-plan/WirdTodayProvider'
import { formatHadithSource, toArabicIndic } from '../lib/format'
import { shellCopy } from '../shell/copy'
import { PageHeader } from '../shell/PageHeader'
import { ScreenContainer } from '../shell/ScreenContainer'
import { Text } from '../shell/Text'
import { Accordion } from '../ui/Accordion'
import { Button } from '../ui/Button'
import { StateView } from '../ui/StateView'
import { ADHKAR_NATIVE_COPY, COPY, DAILY_CATEGORY_ID, ONCE_DAILY_CATEGORIES } from './copy'
import { useAdhkarFlow } from './useAdhkarFlow'
import { useDailyAdhkarProgress } from './useDailyAdhkarProgress'

const VIBRATION_DURATION_MS = 20
const PREVIEW_COUNT = 2
const COUNTER_MIN_HEIGHT_DP = 72
const NEXT_DHIKR_PAUSE_MS = 400

type ReaderProgress = {
  counts: number[]
  targets: number[]
  index: number
  finished: boolean
  markedInWird: boolean
  onCount: () => void
  onRestart: () => void
  error?: string
  loading?: boolean
  loadFailed?: boolean
  onRetryLoad?: () => void
}

export function AdhkarReader({ category }: { category: AdhkarCategory }) {
  return category.id === DAILY_CATEGORY_ID ? (
    <DailyReader category={category} />
  ) : (
    <FlowReader category={category} />
  )
}

function FlowReader({ category }: { category: AdhkarCategory }) {
  const day = useWirdToday()
  const flow = useAdhkarFlow(category.id, category.items, day)
  const counts = category.items.map((item, index) => {
    if (flow.state.finished || index < flow.state.index) return item.repeat
    return index === flow.state.index ? flow.state.count : 0
  })
  const progress: ReaderProgress = {
    counts,
    targets: category.items.map((item) => item.repeat),
    index: flow.state.index,
    finished: flow.state.finished,
    markedInWird: flow.markedInWird,
    onCount: flow.tap,
    onRestart: flow.restart,
  }
  return <Reader category={category} progress={progress} />
}

function DailyReader({ category }: { category: AdhkarCategory }) {
  const daily = useDailyAdhkarProgress()
  const states = category.items.map(daily.getItemState)
  const first = states.findIndex((item) => !item.done)
  function count() {
    const item = category.items[first]
    if (item) void daily.tap(item, daily.checklistItems.get(item.id))
  }
  function restart() {
    category.items.forEach((item) => daily.reset(item.id))
  }
  const progress: ReaderProgress = {
    counts: states.map((item) => item.count),
    targets: states.map((item) => item.target),
    index: Math.max(first, 0),
    finished: first === -1,
    markedInWird: false,
    onCount: count,
    onRestart: restart,
    loading: daily.isLoading,
    loadFailed: daily.loadFailed,
    onRetryLoad: daily.retryLoad,
    error: Object.values(daily.failedItems).some(Boolean)
      ? ADHKAR_NATIVE_COPY.completionFailed
      : undefined,
  }
  return <Reader category={category} progress={progress} />
}

function Reader({ category, progress }: { category: AdhkarCategory; progress: ReaderProgress }) {
  const router = useRouter()
  const [expanded, setExpanded] = useState(false)
  const scrollRef = useRef<ScrollViewInstance>(null)
  const pausedUntil = useRef(0)
  const tappedCount = useRef(0)
  const index = progress.index
  const item = category.items[index]
  const count = progress.counts[index] ?? 0
  const target = progress.targets[index] ?? item?.repeat ?? 1
  const isSaidOnce = target === 1
  const upcoming = category.items.slice(index + 1, index + 1 + PREVIEW_COUNT)
  const countLabel = isSaidOnce ? COPY.readerSaidOnceLabel : COPY.readerCountLabel

  useLayoutEffect(() => {
    tappedCount.current = count
  }, [category.id, item?.id, count])

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false })
  }, [category.id, item?.id])

  function increment() {
    if (!item || count >= target || progress.loading || Date.now() < pausedUntil.current) return
    progress.onCount()
    // Several taps can arrive before the next render, so `count` alone may miss the last one.
    tappedCount.current += 1
    if (tappedCount.current === target) {
      // Fast counting often adds a tap or two, which must not count a dhikr not read yet.
      pausedUntil.current = Date.now() + NEXT_DHIKR_PAUSE_MS
      Vibration.vibrate(VIBRATION_DURATION_MS)
    }
  }

  if (progress.loadFailed && progress.onRetryLoad) {
    return (
      <ScreenContainer testID="adhkar-reader">
        <PageHeader backHref="/adhkar" title={category.title} />
        <StateView
          kind="error"
          title={ADHKAR_NATIVE_COPY.loadFailed}
          action={{ label: shellCopy.retry, onPress: progress.onRetryLoad }}
        />
      </ScreenContainer>
    )
  }
  if (progress.loading) {
    return (
      <ScreenContainer testID="adhkar-reader">
        <StateView kind="loading" />
      </ScreenContainer>
    )
  }
  if (progress.finished) {
    return (
      <ScreenContainer testID="adhkar-reader">
        <View className="gap-4">
          <PageHeader backHref="/adhkar" title={category.title} />
          <Text className="font-display text-sheet-title text-ink">{COPY.readerFinishedTitle}</Text>
          <Text className="text-body text-mute">{COPY.readerFinishedBody}</Text>
          {progress.markedInWird && ONCE_DAILY_CATEGORIES.has(category.id) ? (
            <Text className="text-body text-ink">{COPY.markedInWird}</Text>
          ) : null}
          <Button
            label={COPY.readerBack}
            onPress={() => router.replace('/adhkar')}
            variant="solid"
          />
          <Button label={COPY.restart} onPress={progress.onRestart} />
          <Reference
            category={category}
            progress={progress}
            expanded={expanded}
            onToggle={() => setExpanded(!expanded)}
          />
        </View>
      </ScreenContainer>
    )
  }
  if (!item) return null

  const counter = (
    <View className="border-t border-line px-6 py-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={countLabel}
        accessibilityLiveRegion="polite"
        accessibilityValue={{ min: 0, max: target, now: count }}
        accessibilityActions={[{ name: 'increment' }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'increment') increment()
        }}
        onPress={increment}
        className="justify-center gap-2 rounded-tile bg-accent px-5 py-3 active:opacity-80"
        style={{ minHeight: COUNTER_MIN_HEIGHT_DP }}
      >
        <View
          className={`flex-row items-center ${isSaidOnce ? 'justify-center' : 'justify-between'}`}
        >
          <Text className="font-sans-bold text-card-title text-on-accent">{countLabel}</Text>
          {isSaidOnce ? null : (
            <Text className="font-sans-bold text-card-title text-on-accent">
              {COPY.readerCount(count, target)}
            </Text>
          )}
        </View>
        {isSaidOnce ? null : (
          <View className="h-1.5 overflow-hidden rounded-pill bg-on-accent/25">
            <View
              className="h-full rounded-pill bg-on-accent"
              style={{ width: `${(count / target) * 100}%` }}
            />
          </View>
        )}
      </Pressable>
    </View>
  )

  return (
    <ScreenContainer testID="adhkar-reader" scrollRef={scrollRef} footer={counter}>
      <View className="gap-4">
        <PageHeader backHref="/adhkar" title={category.title} />
        <Text className="text-meta text-mute">
          {toArabicIndic(index + 1)} / {toArabicIndic(category.items.length)}
        </Text>
        <View
          testID="adhkar-reader-current"
          className="gap-4 rounded-card border border-line bg-surface p-6"
        >
          <DhikrContent item={item} isCurrent />
        </View>
        {progress.error ? (
          <Text accessibilityRole="alert" className="text-meta text-gold-ink">
            {progress.error}
          </Text>
        ) : null}
        {upcoming.length > 0 ? (
          <View className="gap-2">
            <Text className="font-sans-bold text-body text-ink">{COPY.readerNext}</Text>
            {upcoming.map((next, offset) => (
              <View key={next.id} className="flex-row gap-4">
                <Text numberOfLines={1} className="flex-1 text-meta text-mute">
                  {next.text}
                </Text>
                <Text className="shrink-0 text-meta text-gold-ink">
                  ×{toArabicIndic(progress.targets[index + offset + 1])}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        <Reference
          category={category}
          progress={progress}
          expanded={expanded}
          onToggle={() => setExpanded(!expanded)}
        />
      </View>
    </ScreenContainer>
  )
}

function Reference({
  category,
  progress,
  expanded,
  onToggle,
}: {
  category: AdhkarCategory
  progress: ReaderProgress
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <Accordion
      title={`${COPY.allSectionAdhkar} (${toArabicIndic(category.items.length)})`}
      expanded={expanded}
      onToggle={onToggle}
    >
      {category.items.map((entry, entryIndex) => (
        <View key={entry.id} testID={`adhkar-reader-item-${entry.id}`} className="gap-2 py-3">
          <DhikrContent item={entry} />
          <Text className="text-meta text-accent">
            {progress.counts[entryIndex] >= progress.targets[entryIndex]
              ? COPY.done
              : entryIndex === progress.index
                ? COPY.readerCount(progress.counts[entryIndex], progress.targets[entryIndex])
                : `×${toArabicIndic(progress.targets[entryIndex])}`}
          </Text>
        </View>
      ))}
    </Accordion>
  )
}

function DhikrContent({ item, isCurrent = false }: { item: Dhikr; isCurrent?: boolean }) {
  return (
    <View className={isCurrent ? 'gap-4' : 'gap-2'}>
      <Text
        allowFontScaling
        accessibilityLiveRegion={isCurrent ? 'polite' : 'none'}
        className={`font-text text-start text-ink ${isCurrent ? 'text-reading' : 'text-daily-line'}`}
      >
        {toArabicIndic(item.text)}
      </Text>
      {item.instruction ? (
        <Text className="text-body text-start text-mute">{toArabicIndic(item.instruction)}</Text>
      ) : null}
      {item.virtue ? (
        <View className={isCurrent ? 'gap-1 border-t border-line pt-4' : 'gap-1'}>
          <Text className="font-sans-bold text-meta text-start text-gold-ink">{COPY.virtue}</Text>
          <Text className="text-body text-start text-ink">{toArabicIndic(item.virtue)}</Text>
        </View>
      ) : null}
      {item.source ? (
        <View className="gap-1">
          <Text className="text-meta text-start text-mute">{formatHadithSource(item.source)}</Text>
          {item.grade ? (
            <Text className="font-sans-bold text-meta text-start text-mute">
              {COPY.hadithGrade(item.grade)}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}
