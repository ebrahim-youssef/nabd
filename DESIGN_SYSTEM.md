# Design system

The source is the Claude Design artifact [nabd](https://claude.ai/artifact/RkhFPns49rDaDVDgMxG4ah).
Tokens are copied into the repository by hand; there is no MCP sync.

## Colors

| Token          | Light                    | Dark                     |
| -------------- | ------------------------ | ------------------------ |
| `bg`           | `#F5F0E5`                | `#06171A`                |
| `surface`      | `#FFFFFF`                | `#0D2527`                |
| `now`          | `#FBF6EA`                | `#102C2E`                |
| `line`         | `#E7DECB`                | `#183539`                |
| `track`        | `#EDE5D3`                | `#183539`                |
| `ink`          | `#13302A`                | `#ECF2EE`                |
| `mute`         | `#596962`                | `#93A8A3`                |
| `hero`         | `#0B3A32`                | `#030D10`                |
| `hero-ink`     | `#F2E5C6`                | `#F2E5C6`                |
| `hero-mute`    | `#B9C9C2`                | `#8DA19C`                |
| `gold`         | `#CFA552`                | `#D9B25E`                |
| `gold-ink`     | `#825F1C`                | `#D9B25E`                |
| `progress`     | `#8A6620`                | `#D9B25E`                |
| `accent`       | `#114A40`                | `#D9B25E`                |
| `on-accent`    | `#FFFFFF`                | `#1A1405`                |
| `box`          | `#9A8866`                | `#5E7E80`                |
| `tick`         | `#13302A`                | `#06171A`                |
| `toast-action` | `#CFA552`                | `#8A6620`                |
| `scrim`        | `rgba(11,30,26,0.45)`    | `rgba(0,0,0,0.6)`        |
| `sun`          | `#FFE3A3`                | `#FFE3A3`                |
| `moon`         | `#F4E2B4`                | `#F4E2B4`                |
| `path-rest`    | `rgba(242,229,198,0.22)` | `rgba(242,229,198,0.22)` |
| `mark-rest`    | `rgba(242,229,198,0.4)`  | `rgba(242,229,198,0.4)`  |

### Prayer time theme

The fourth theme option (ADR-0024) moves between four palettes: Light, Afternoon, Dusk and Dark.
Afternoon and Dusk change only these tokens:

| Token       | Afternoon (over Light) | Dusk (over Dark) |
| ----------- | ---------------------- | ---------------- |
| `bg`        | `#E8DCC3`              | `#152E30`        |
| `surface`   | `#FAF3E3`              | `#1E3B3D`        |
| `now`       | `#F3E8CF`              | `#234345`        |
| `line`      | `#D9CBAC`              | `#2D5052`        |
| `track`     | `#DFD2B5`              | `#2D5052`        |
| `mute`      | `#4A5953`              | `#ACBFBA`        |
| `hero`      | `#0A332C`              | `#0A1F22`        |
| `hero-mute` | as Light               | `#A0B3AE`        |
| `gold-ink`  | `#6F5016`              | `#DEB763`        |
| `progress`  | `#6F5016`              | as Dark          |
| `box`       | `#83714F`              | `#8AA8A9`        |
| `tick`      | as Light               | `#152E30`        |

`src/__tests__/theme-contrast.test.ts` checks the text and control pairs of all four palettes.

## Type

| Token          | Size / line height          | Family      |
| -------------- | --------------------------- | ----------- |
| `screen-title` | 30px / 48px                 | Display     |
| `prayer-name`  | 27px / 43px                 | Display     |
| `sheet-title`  | 22px / 35px                 | Display     |
| `tile-count`   | 20px / 32px                 | Display     |
| `card-title`   | 18px / 29px                 | Display     |
| `countdown`    | 22px / 28px, 0.5px tracking | Sans Medium |
| `row-label`    | 15px / 24px                 | Sans Medium |
| `button`       | 15px / 24px                 | Sans Bold   |
| `body`         | 14px / 22.4px               | Sans        |
| `meta`         | 12.5px / 20px               | Sans        |
| `caption`      | 12px / 19px                 | Sans        |
| `chip`         | 11px / 18px                 | Sans Bold   |
| `daily-line`   | 13.5px / 21.6px             | Text        |
| `reading`      | 19px / 34px                 | Text        |

Font families are Thmanyah Serif Display Bold, Thmanyah Sans Regular, Thmanyah Sans Medium,
Thmanyah Sans Bold, and Thmanyah Serif Text Regular. The license permits app embedding only.
Keep the files only in the git-ignored `assets/fonts/thmanyah/` directory; never commit or host
them. Copy the five OTFs there locally; release build scripts stop when a file is missing, empty,
or smaller than 1 KB.
Design weight 600 uses the Bold file because no SemiBold file is licensed.

Thmanyah draws some letters deeper than the line, such as ي and ح at the end of a word. React Native
hides text overflow by default and Android then cuts them, so `src/shell/Text.tsx` sets
`overflow: visible`. Always use that component, and do not set `overflow-hidden` on a Text.

## Radius and size

| Radius token     | Value |
| ---------------- | ----: |
| `control`        |    10 |
| `button`         |    14 |
| `tile`           |    18 |
| `card`           |    20 |
| `widget`, `tabs` |    26 |
| `sheet`          |    28 |
| `hero`           |    30 |
| `pill`           |  9999 |

| Size token | Value |
| ---------- | ----: |
| Row        |    46 |
| Star       |    28 |
| Icon       |    24 |
| Pattern    |    56 |
| Tab bar    |    86 |

Large text must remain usable at 130% and 200% text scaling.

## Components

- `SectionHeader({ title })` — labels a content section; `title`.
- `ListGroup({ children })` — groups adjacent settings rows in one card; `children`.
- `ListRow({ label, description?, value?, icon?, onPress?, accessory?, current?, testID? })` — presents a setting or navigable row.
- `SegmentedControl<T>({ options, value, onChange, accessibilityLabel })` — selects one value from a short set; `options`, `value`, `onChange`, `accessibilityLabel`.
- `SwitchRow({ label, description?, value, onValueChange, disabled?, disabledReason? })` — toggles a preference with supporting text.
- `OptionCard({ title, description?, selected, onPress, badge?, disabled? })` — selects a described option.
- `Stepper({ label, value, onChange, min?, max, step? })` — adjusts a bounded number by steps or direct numeric entry.
- `StatusCard({ tone, icon, message, detail?, action? })` — reports an inline status with an optional action.
- `StateView({ kind, icon?, title?, body?, action? })` — presents empty, error, or loading content.
- `Accordion({ title, subtitle?, expanded, onToggle, children, testID? })` — reveals controlled supporting content.
- `StatTile({ label, value, caption?, onPress? })` — displays one summary metric, optionally actionable.
- `WeekBars({ days, summary })` — compares seven daily completion ratios with one accessible summary.
- `AudioRow({ label, description, playing, onToggle })` — toggles playback for a named audio item.
- `ToastProvider` and `useToast()` — show one temporary app-wide message with optional undo; `show({ message, onUndo? })`.
