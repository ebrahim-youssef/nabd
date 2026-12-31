import { Circle, Path } from 'react-native-svg'

import { moonPhase } from '../day-plan/headerTimeline'
import { useThemeColors } from '../../theme/tokens'

type MoonPhaseProps = { centerX: number; centerY: number; radius: number; hijriDay: number }

// Below this the lit sliver is thinner than a pixel and the moon looks missing.
const MIN_VISIBLE_FRACTION = 0.12

export function MoonPhase({ centerX, centerY, radius, hijriDay }: MoonPhaseProps) {
  const theme = useThemeColors()
  return (
    <>
      <Circle cx={centerX} cy={centerY} fill={theme.hero} r={radius} />
      <Circle cx={centerX} cy={centerY} fill={theme['path-rest']} r={radius} />
      <Path d={litMoonPath(centerX, centerY, radius, hijriDay)} fill={theme.moon} />
    </>
  )
}

// The lit side is on the right while waxing, as seen from the northern hemisphere.
export function litMoonPath(
  centerX: number,
  centerY: number,
  radius: number,
  hijriDay: number,
): string {
  const { illuminatedFraction, waxing } = moonPhase(hijriDay)
  const fraction = Math.max(MIN_VISIBLE_FRACTION, illuminatedFraction)
  const terminatorRadius = (radius * Math.abs(1 - 2 * fraction)).toFixed(2)
  const outerSweep = waxing ? 1 : 0
  const terminatorSweep = fraction > 0.5 ? outerSweep : 1 - outerSweep
  const top = `${centerX.toFixed(2)} ${(centerY - radius).toFixed(2)}`
  const bottom = `${centerX.toFixed(2)} ${(centerY + radius).toFixed(2)}`
  return `M ${top} A ${radius} ${radius} 0 0 ${outerSweep} ${bottom} A ${terminatorRadius} ${radius} 0 0 ${terminatorSweep} ${top} Z`
}
