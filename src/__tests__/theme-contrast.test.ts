import { AFTERNOON, DARK, DUSK, LIGHT } from '../../theme/tokens'
import type { ThemeColors } from '../../theme/tokens'

type ColorKey = keyof ThemeColors
const pairs: [ColorKey, ColorKey, number][] = [
  ...(['ink', 'mute', 'gold-ink'] as ColorKey[]).flatMap((foreground) =>
    (['bg', 'surface', 'now', 'track'] as ColorKey[]).map(
      (background): [ColorKey, ColorKey, number] => [foreground, background, 4.5],
    ),
  ),
  ...(['hero-ink', 'hero-mute', 'gold'] as ColorKey[]).map(
    (foreground): [ColorKey, ColorKey, number] => [foreground, 'hero', 4.5],
  ),
  ['on-accent', 'accent', 4.5],
  ['box', 'surface', 3],
  ['box', 'bg', 3],
  ['progress', 'track', 3],
  ['toast-action', 'ink', 4.5],
]

function luminance(color: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(color.slice(offset, offset + 2), 16) / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
}

const cases = Object.entries({ LIGHT, AFTERNOON, DUSK, DARK }).flatMap(([name, colors]) =>
  pairs.map(([foreground, background, minimum]) => ({
    name,
    colors,
    foreground,
    background,
    minimum,
  })),
)

it.each(cases)(
  '$name $foreground on $background meets $minimum contrast',
  ({ colors, foreground, background, minimum }) => {
    const values = [luminance(colors[foreground]), luminance(colors[background])].sort(
      (a, b) => b - a,
    )
    expect((values[0] + 0.05) / (values[1] + 0.05)).toBeGreaterThanOrEqual(minimum)
  },
)
