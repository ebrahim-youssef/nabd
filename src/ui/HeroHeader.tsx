import { useEffect, useState } from 'react'
import { PixelRatio, StyleSheet, View } from 'react-native'
import { useColorScheme } from 'nativewind'
import Svg, { Circle, Defs, Path, Pattern, Polygon, Rect } from 'react-native-svg'

import { formatPrayerTime } from '../prayer-times/formatPrayerTime'
import { DAY_MARKER_LABELS } from '../day-plan/copy'
import {
  clampToWirdDay,
  formatRemaining,
  isDaylight,
  resolveHeaderInterval,
  resolveSecondaryMilestone,
} from '../day-plan/headerTimeline'
import { isUsableDayTimes } from '../day-plan/logic'
import { moonHijriDay } from '../day-plan/moonHijriDay'
import type { DayPlanMarker } from '../day-plan/types'
import type { DayPrayerTimes } from '../prayer-times/logic'
import { toArabicIndic } from '../lib/format'
import type { DayId } from '../wird/types'
import { PATTERN_SIZE, TYPE_SCALE, useThemeColors } from '../../theme/tokens'
import { Text } from '../shell/Text'
import { heroPathGeometry } from './heroPathGeometry'
import { MoonPhase } from './MoonPhase'

type HeroHeaderProps = {
  times: DayPrayerTimes | null
  nextFajr: number | null
  day: DayId
  now: number
  dateLabel: string
  noLocationPrompt: string
  progress?: { done: number; required: number }
}

const HERO_WIDTH = 350
const ARC_HEIGHT = 124
const LARGE_FONT_SCALE = 1.3
const FONT_SCALE_FLOAT_TOLERANCE = 0.000001
const ENDPOINT_STAR_RADIUS = 5
const REST_STROKE_WIDTH = 3
const TRAVELLED_STROKE_WIDTH = 4
const PATTERN_OPACITY_LIGHT = 0.15
const PATTERN_OPACITY_DARK = 0.08
const PATTERN_STROKE_WIDTH = 1.2
const SUN_GLOW_RADIUS = 12
const SUN_RADIUS = 8
const SUN_GLOW_OPACITY = 0.28
const MOON_RADIUS = 9
const MINUTE_MS = 60_000
const STAR_POINT_COUNT = 16
const STAR_INNER_RADIUS_SCALE = 0.58
const ANGLE_HALF_TURN = 2
const ANGLE_INCREMENT_DENOMINATOR = 8
const ANGLE_START_OFFSET = 0.5
// Android enlarges big sizes less than small ones, so a scaled line height ends up shorter than the
// letters it holds. Without one, the line takes the height the font asks for.
const LARGE_TEXT_STYLE = {
  name: { fontSize: parseFloat(TYPE_SCALE['prayer-name'].size) },
  countdown: { fontSize: parseFloat(TYPE_SCALE.countdown.size) },
  caption: { fontSize: parseFloat(TYPE_SCALE.caption.size) },
}
const STAR_PATTERN =
  '28,6 34.1,13.2 43.6,12.4 42.8,21.9 50,28 42.8,34.1 43.6,43.6 34.1,42.8 28,50 21.9,42.8 12.4,43.6 13.2,34.1 6,28 13.2,21.9 12.4,12.4 21.9,13.2'

export function HeroHeader({
  times,
  nextFajr,
  day,
  now,
  dateLabel,
  noLocationPrompt,
  progress,
}: HeroHeaderProps) {
  const theme = useThemeColors()
  const { colorScheme } = useColorScheme()
  const [tick, setTick] = useState({ base: now, at: now })
  // A new `now` from the parent wins over the local tick, so a clock moved back is followed.
  const localNow = tick.base === now ? tick.at : now
  const clockNow = times ? clampToWirdDay(localNow, times, nextFajr) : localNow
  const isDark = colorScheme === 'dark'
  const interval = times ? resolveHeaderInterval(clockNow, times, nextFajr) : null
  const milestone = times ? resolveSecondaryMilestone(clockNow, times, nextFajr) : null
  const nextEventAt = interval?.end.at ?? null
  const milestoneAt = milestone?.at ?? null

  useEffect(() => {
    const targets = [nextEventAt, milestoneAt].filter((at) => at !== null)
    if (targets.length === 0) return
    const delay = Math.min(...targets.map((at) => msUntilTextChanges(at - clockNow)))
    const timer = setTimeout(() => setTick({ base: now, at: Date.now() }), delay)
    return () => clearTimeout(timer)
  }, [clockNow, milestoneAt, nextEventAt, now])

  if (!times || !isUsableDayTimes(times)) {
    return (
      <View
        className="min-h-[76px] justify-center rounded-b-hero bg-hero px-5 py-3"
        testID="hero-collapsed"
      >
        <Text className="font-sans-medium text-body text-hero-ink" testID="hero-location-prompt">
          {noLocationPrompt}
        </Text>
      </View>
    )
  }

  // No interval here means isha has started and there is no later fajr to count down to.
  const currentId = interval?.start.id ?? 'isha'
  const end = interval?.end ?? null
  const isLargeText = PixelRatio.getFontScale() >= LARGE_FONT_SCALE - FONT_SCALE_FLOAT_TOLERANCE
  const strip = makeStrip(times, end)
  const title = end?.label ?? DAY_MARKER_LABELS.isha
  const countdown = end ? formatRemaining(end.at - clockNow) : null
  const milestoneLine = milestone
    ? `${milestone.label} ${formatRemaining(milestone.at - clockNow)}`
    : null
  const topRow = (
    <View className="flex-row flex-wrap items-center justify-between gap-2">
      <Text className="font-sans text-body text-hero-mute">{dateLabel}</Text>
      {progress ? (
        <Text className="rounded-pill border border-hero-mute px-2 py-0.5 font-sans-medium text-caption text-hero-ink">
          يومك{' '}
          <Text className="font-sans-bold text-caption text-gold">
            {toArabicIndic(progress.done)}/{toArabicIndic(progress.required)}
          </Text>
        </Text>
      ) : null}
    </View>
  )
  const stripCells = strip.map((entry) => (
    <StripCell
      key={entry.id}
      entry={entry}
      wraps={isLargeText}
      state={entry.id === currentId ? 'current' : entry.id === end?.id ? 'next' : 'other'}
    />
  ))

  if (isLargeText || !interval) {
    return (
      <View
        className="gap-3 rounded-b-hero bg-hero px-5 pb-5 pt-[22px]"
        testID={interval ? 'hero-large-text' : 'hero-no-countdown'}
      >
        {topRow}
        <View>
          <Text className="font-display text-hero-ink" style={LARGE_TEXT_STYLE.name}>
            {title}
          </Text>
          {countdown ? (
            <Text className="-mt-2 font-sans-medium text-gold" style={LARGE_TEXT_STYLE.countdown}>
              {countdown}
            </Text>
          ) : null}
          {milestoneLine ? (
            <Text className="-mt-1 font-sans text-hero-mute" style={LARGE_TEXT_STYLE.caption}>
              {milestoneLine}
            </Text>
          ) : null}
        </View>
        <View className="flex-row flex-wrap gap-y-3">{stripCells}</View>
      </View>
    )
  }

  const geometry = heroPathGeometry(HERO_WIDTH, ARC_HEIGHT, interval.progress)
  const marker = geometry.pointAt(interval.progress)
  const startPoint = geometry.pointAt(0)
  const endPoint = geometry.pointAt(1)

  return (
    <View
      className="overflow-hidden rounded-b-hero bg-hero px-5 pb-6 pt-[22px]"
      testID="hero-expanded"
    >
      <Svg
        accessible={false}
        height="100%"
        style={[
          StyleSheet.absoluteFill,
          { opacity: isDark ? PATTERN_OPACITY_DARK : PATTERN_OPACITY_LIGHT },
        ]}
        width="100%"
      >
        <Defs>
          <Pattern
            id="home-star-pattern"
            patternUnits="userSpaceOnUse"
            width={PATTERN_SIZE}
            height={PATTERN_SIZE}
          >
            <Polygon
              points={STAR_PATTERN}
              fill="none"
              stroke={theme.gold}
              strokeWidth={PATTERN_STROKE_WIDTH}
            />
          </Pattern>
        </Defs>
        <Rect fill="url(#home-star-pattern)" height="100%" width="100%" />
      </Svg>
      {topRow}
      <View className="mt-1 min-h-[124px]">
        <Svg
          accessible={false}
          height={ARC_HEIGHT}
          style={{ position: 'absolute', top: 0 }}
          viewBox={`0 0 ${HERO_WIDTH} ${ARC_HEIGHT}`}
          width="100%"
        >
          <Path
            d={geometry.restPath}
            fill="none"
            stroke={theme['path-rest']}
            strokeDasharray="1 8"
            strokeLinecap="round"
            strokeWidth={REST_STROKE_WIDTH}
          />
          {geometry.travelledPath ? (
            <Path
              d={geometry.travelledPath}
              fill="none"
              stroke={theme.gold}
              strokeLinecap="round"
              strokeWidth={TRAVELLED_STROKE_WIDTH}
            />
          ) : null}
          <Polygon
            fill={theme.gold}
            points={starPoints(startPoint.x, startPoint.y, ENDPOINT_STAR_RADIUS)}
          />
          <Polygon
            fill={theme['mark-rest']}
            points={starPoints(endPoint.x, endPoint.y, ENDPOINT_STAR_RADIUS)}
          />
          {isDaylight(clockNow, times) ? (
            <>
              <Circle
                cx={marker.x}
                cy={marker.y}
                fill={theme.sun}
                opacity={SUN_GLOW_OPACITY}
                r={SUN_GLOW_RADIUS}
              />
              <Circle cx={marker.x} cy={marker.y} fill={theme.sun} r={SUN_RADIUS} />
            </>
          ) : (
            <MoonPhase
              centerX={marker.x}
              centerY={marker.y}
              hijriDay={moonHijriDay(day, clockNow, times.maghrib)}
              radius={MOON_RADIUS}
            />
          )}
        </Svg>
        <View className="items-center pt-10">
          <Text className="font-display text-prayer-name text-hero-ink">{title}</Text>
          <Text className="font-sans-medium text-countdown text-gold">{countdown}</Text>
          {milestoneLine ? (
            <Text className="font-sans text-caption text-hero-mute">{milestoneLine}</Text>
          ) : null}
        </View>
      </View>
      <View className="mt-2 flex-row justify-between">{stripCells}</View>
    </View>
  )
}

function StripCell({
  entry,
  state,
  wraps,
}: {
  entry: DayPlanMarker
  wraps: boolean
  state: 'current' | 'next' | 'other'
}) {
  const time = formatPrayerTime(entry.at)
  const tone = {
    current: ['font-sans-bold text-gold', 'font-sans-bold text-gold'],
    next: ['font-sans-bold text-hero-ink', 'font-sans-bold text-hero-ink'],
    other: ['font-sans-medium text-hero-ink', 'font-sans text-hero-mute'],
  }[state]
  const labelSize = wraps ? '-mt-2' : 'text-caption'
  const textStyle = wraps ? LARGE_TEXT_STYLE.caption : undefined
  const stateLabel = { current: '، الوقت الحالي', next: '، الوقت القادم', other: '' }[state]
  return (
    <View
      accessible
      accessibilityLabel={`${entry.label} ${time}${stateLabel}`}
      className={`items-center ${wraps ? 'w-1/3' : 'flex-1'}`}
    >
      <Text className={`${wraps ? '' : 'text-caption'} ${tone[0]}`} style={textStyle}>
        {time}
      </Text>
      <Text className={`${labelSize} ${tone[1]}`} style={textStyle}>
        {entry.label}
      </Text>
    </View>
  )
}

// After isha the coming fajr replaces the one that has passed and moves to the end.
function makeStrip(times: DayPrayerTimes, end: DayPlanMarker | null): DayPlanMarker[] {
  const fajr = { id: 'fajr', label: DAY_MARKER_LABELS.fajr, at: times.fajr }
  const rest = [
    { id: 'sunrise', label: DAY_MARKER_LABELS.sunrise, at: times.sunrise },
    { id: 'dhuhr', label: DAY_MARKER_LABELS.dhuhr, at: times.dhuhr },
    { id: 'asr', label: DAY_MARKER_LABELS.asr, at: times.asr },
    { id: 'maghrib', label: DAY_MARKER_LABELS.maghrib, at: times.maghrib },
    { id: 'isha', label: DAY_MARKER_LABELS.isha, at: times.isha },
  ]
  return end?.id === 'fajr' ? [...rest, end] : [fajr, ...rest]
}

// One extra millisecond moves past the exact minute, where the text still shows the old value.
function msUntilTextChanges(remainingMs: number): number {
  return (remainingMs % MINUTE_MS || MINUTE_MS) + 1
}

function starPoints(centerX: number, centerY: number, radius: number): string {
  return Array.from({ length: STAR_POINT_COUNT }, (_, index) => {
    const angle = (Math.PI * index) / ANGLE_INCREMENT_DENOMINATOR - Math.PI * ANGLE_START_OFFSET
    const pointRadius = index % ANGLE_HALF_TURN === 0 ? radius : radius * STAR_INNER_RADIUS_SCALE
    const x = (centerX + Math.cos(angle) * pointRadius).toFixed(2)
    const y = (centerY + Math.sin(angle) * pointRadius).toFixed(2)
    return `${x},${y}`
  }).join(' ')
}
