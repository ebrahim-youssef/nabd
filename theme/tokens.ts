import { useColorScheme } from 'nativewind'
import { createContext, useContext } from 'react'

export const LIGHT = {
  bg: '#F5F0E5',
  surface: '#FFFFFF',
  now: '#FBF6EA',
  line: '#E7DECB',
  track: '#EDE5D3',
  ink: '#13302A',
  mute: '#596962',
  hero: '#0B3A32',
  'hero-ink': '#F2E5C6',
  'hero-mute': '#B9C9C2',
  gold: '#CFA552',
  'gold-ink': '#825F1C',
  progress: '#8A6620',
  accent: '#114A40',
  'on-accent': '#FFFFFF',
  box: '#9A8866',
  tick: '#13302A',
  'toast-action': '#CFA552',
  scrim: 'rgba(11,30,26,0.45)',
  sun: '#FFE3A3',
  moon: '#F4E2B4',
  'path-rest': 'rgba(242,229,198,0.22)',
  'mark-rest': 'rgba(242,229,198,0.4)',
} as const

export const DARK = {
  bg: '#06171A',
  surface: '#0D2527',
  now: '#102C2E',
  line: '#183539',
  track: '#183539',
  ink: '#ECF2EE',
  mute: '#93A8A3',
  hero: '#030D10',
  'hero-ink': '#F2E5C6',
  'hero-mute': '#8DA19C',
  gold: '#D9B25E',
  'gold-ink': '#D9B25E',
  progress: '#D9B25E',
  accent: '#D9B25E',
  'on-accent': '#1A1405',
  box: '#5E7E80',
  tick: '#06171A',
  'toast-action': '#8A6620',
  scrim: 'rgba(0,0,0,0.6)',
  sun: '#FFE3A3',
  moon: '#F4E2B4',
  'path-rest': 'rgba(242,229,198,0.22)',
  'mark-rest': 'rgba(242,229,198,0.4)',
} as const

export type ThemeColors = { [Key in keyof typeof LIGHT]: string }

export const AFTERNOON: ThemeColors = {
  ...LIGHT,
  bg: '#E8DCC3',
  surface: '#FAF3E3',
  now: '#F3E8CF',
  line: '#D9CBAC',
  track: '#DFD2B5',
  mute: '#4A5953',
  'gold-ink': '#6F5016',
  progress: '#6F5016',
  box: '#83714F',
  hero: '#0A332C',
}

export const DUSK: ThemeColors = {
  ...DARK,
  bg: '#152E30',
  surface: '#1E3B3D',
  now: '#234345',
  line: '#2D5052',
  track: '#2D5052',
  mute: '#ACBFBA',
  'gold-ink': '#DEB763',
  hero: '#0A1F22',
  'hero-mute': '#A0B3AE',
  box: '#8AA8A9',
  tick: '#152E30',
}

export const RADII = {
  control: 10,
  button: 14,
  tile: 18,
  card: 20,
  widget: 26,
  tabs: 26,
  sheet: 28,
  hero: 30,
  pill: 9999,
} as const

export const TYPE_SCALE = {
  'screen-title': { size: '30px', lineHeight: '48px' },
  'prayer-name': { size: '27px', lineHeight: '43px' },
  'sheet-title': { size: '22px', lineHeight: '35px' },
  'tile-count': { size: '20px', lineHeight: '32px' },
  'card-title': { size: '18px', lineHeight: '29px' },
  countdown: { size: '22px', lineHeight: '28px', letterSpacing: '0.5px' },
  'row-label': { size: '15px', lineHeight: '24px' },
  button: { size: '15px', lineHeight: '24px' },
  body: { size: '14px', lineHeight: '22.4px' },
  meta: { size: '12.5px', lineHeight: '20px' },
  caption: { size: '12px', lineHeight: '19px' },
  chip: { size: '11px', lineHeight: '18px' },
  'daily-line': { size: '13.5px', lineHeight: '21.6px' },
  reading: { size: '19px', lineHeight: '34px' },
} as const

export const SHADOWS = {
  light: {
    card: '0 10px 26px -18px rgba(11,58,50,0.45)',
    sheet: '0 -10px 40px rgba(0,0,0,0.25)',
  },
  dark: {
    card: '0 0 0 0 rgba(0,0,0,0)',
    sheet: '0 -10px 40px rgba(0,0,0,0.25)',
  },
} as const

export const ROW_HEIGHT = 46
export const STAR_SIZE = 28
export const ICON_SIZE = 24
export const PATTERN_SIZE = 56
export const TABBAR_HEIGHT = 86

export const ThemeColorsContext = createContext<ThemeColors | null>(null)

export function themeVariables(colors: ThemeColors): Record<string, string> {
  const variables: Record<string, string> = {}
  for (const [key, value] of Object.entries(colors)) {
    if (value.startsWith('#')) {
      const channels = [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16))
      variables[`--color-${key}`] = channels.join(' ')
    } else {
      const [red, green, blue, alpha] = value
        .slice(5, -1)
        .split(',')
        .map((part) => part.trim())
      variables[`--color-${key}`] = [red, green, blue].join(' ')
      variables[`--alpha-${key}`] = alpha
    }
  }
  return variables
}

export function useThemeColors(): ThemeColors {
  const { colorScheme } = useColorScheme()
  const colors = useContext(ThemeColorsContext)
  return colors ?? (colorScheme === 'dark' ? DARK : LIGHT)
}
