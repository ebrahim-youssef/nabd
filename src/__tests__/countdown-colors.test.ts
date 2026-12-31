import { readFileSync } from 'fs'
import { join } from 'path'

const resourceRoot = join(process.cwd(), 'modules/nabd-device/android/src/main/res')
const tokens = readFileSync(join(process.cwd(), 'theme/tokens.ts'), 'utf8')
const themeValues =
  tokens
    .slice(tokens.indexOf('export const LIGHT'), tokens.indexOf('export type ThemeColors'))
    .match(/#[0-9A-Fa-f]{6}\b/g) ?? []

function readColors(directory: string): Record<string, string> {
  const xml = readFileSync(join(resourceRoot, directory, 'nabd_countdown_colors.xml'), 'utf8')
  return Object.fromEntries(
    Array.from(xml.matchAll(/<color name="([^"]+)">(#[0-9A-Fa-f]{6})<\/color>/g), (match) => [
      match[1],
      match[2],
    ]),
  )
}

function luminance(color: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(color.slice(offset, offset + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
}

function contrast(first: string, second: string): number {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a)
  return (values[0] + 0.05) / (values[1] + 0.05)
}

const states = ['after', 'approaching', 'neutral']
const light = readColors('values')
const dark = readColors('values-night')

test('uses the same names in both files', () => {
  const expectedNames = states
    .flatMap((state) => ['bg', 'text', 'accent'].map((part) => `nabd_countdown_${state}_${part}`))
    .sort()
  expect(Object.keys(light).sort()).toEqual(expectedNames)
  expect(Object.keys(dark).sort()).toEqual(expectedNames)
})

test('uses every colour from the theme', () => {
  for (const colors of [light, dark]) {
    for (const color of Object.values(colors)) expect(themeValues).toContain(color)
  }
})

test('provides readable text', () => {
  for (const colors of [light, dark]) {
    for (const state of states) {
      expect(
        contrast(colors[`nabd_countdown_${state}_text`], colors[`nabd_countdown_${state}_bg`]),
      ).toBeGreaterThanOrEqual(4.5)
    }
  }
})

test('uses each state colour and drawable on its pill', () => {
  const layout = readFileSync(join(resourceRoot, 'layout', 'nabd_countdown_expanded.xml'), 'utf8')
  for (const state of states) {
    const pill = layout.match(
      new RegExp(`<TextView\\s+android:id="@\\+id/nabd_countdown_status_${state}"[\\s\\S]*?/>`),
    )
    expect(pill?.[0]).toContain(`android:textColor="@color/nabd_countdown_${state}_text"`)
    expect(pill?.[0]).toContain(`android:background="@drawable/nabd_countdown_pill_${state}"`)
  }
})
