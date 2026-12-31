# ADR-0024 — A theme that follows the prayer times

- **Status:** accepted
- **Date:** 2027-01-01

## Context

The owner asked for a fourth theme option that shows where the sun is when the app opens (#308):
light by day, darker after asr, soft dark at maghrib, fully dark from isha, lighter again from fajr.

## Decision

Four fixed palettes, switched at prayer times computed on the phone from the saved location:

| From                             | Palette   |
| -------------------------------- | --------- |
| isha                             | Dark      |
| fajr                             | Dusk      |
| halfway between fajr and sunrise | Afternoon |
| sunrise                          | Light     |
| asr                              | Afternoon |
| maghrib                          | Dusk      |

`ThemeProvider` is the only code that sets the colour scheme. Afternoon counts as light and Dusk as
dark. Without a usable location the option follows the phone's theme and Settings says so. The
default stays "follow the phone".

Rejected: blending colours continuously (halfway between light and dark, text loses its contrast);
fixed clock hours (wrong by season and city).

## Consequences

- A new colour token needs a value that passes `theme-contrast.test.ts` in all four palettes.
- Colours come from tokens or `useThemeColors()`. A hard-coded colour will not follow the theme.
- Notifications and widgets are drawn by Android and keep following the phone's theme.
