# Design System - Literal UI Parity

The goal is **pixel-faithful reproduction** of the web app's look, not a
reinterpretation. The web app uses an **"iOS 26 Liquid Glass"** aesthetic:
translucent frosted cards over a soft mesh-gradient background, a monochrome
(black/white) ink palette, Apple-style typography, and a faint film-grain
overlay. Every token and pattern below is extracted verbatim from the web repo
(`src/app/globals.css`, `src/components/*`, `src/app/dashboard/*`). Use these
exact values.

> Source of truth: `../finboom/src/app/globals.css`. When in doubt, open the web
> component named in each section and match it.

## Color tokens (exact)

These come from `globals.css` `:root` (light) and `.dark`. Note the app is
**monochrome** - the "accent" is near-black `#1d1d1f`, NOT a green. (Earlier
drafts of these docs said light `#e8eaf0` / dark `#0a0a0a` / green `#34c759`;
that was wrong. The manifest `theme-color` is `#f2f1f4`/`#121214`; the actual
rendered canvas is below.)

| Token              | Light                       | Dark                         |
| ------------------ | --------------------------- | ---------------------------- |
| background         | `#f5f5f7`                   | `#000000`                    |
| foreground (ink)   | `#1d1d1f`                   | `#f5f5f7`                    |
| card               | `rgba(255,255,255,0.6)`     | `rgba(30,30,32,0.6)`         |
| primary            | `#1d1d1f`                   | `#f5f5f7`                    |
| primary-foreground | `#ffffff`                   | `#000000`                    |
| secondary text     | `#6e6e73`                   | `#c7c7cc`                    |
| muted text         | `#86868b`                   | `#aeaeb2`                    |
| destructive        | `#ff3b30`                   | `#ff453a`                    |
| border             | `rgba(255,255,255,0.4)`     | `rgba(255,255,255,0.12)`     |
| radius             | `1.25rem` (20px)            | same                         |

> Text legibility tweak from the web (`globals.css` lines ~510-520): on glass,
> `#86868b`/`#6e6e73` are darkened to `#48484a` (light) / `#aeaeb2` (dark). Mirror
> this for body/secondary text.

Semantic accents (used sparingly, only on specific cards - see Dashboard):
- Receivable / positive: `green-600` `#16a34a` icon, `green-700` `#15803d` value,
  `green-50` `#f0fdf4` icon chip.
- Dues / warning: `orange-600` `#ea580c`, `orange-700` `#c2410c`, `orange-50`.
- SIPs: `indigo-600` `#4f46e5`, `indigo-50`.
- Active profile dot: `#34c759`.

## Glass material tokens (exact)

From `globals.css`. There are three glass treatments:

```
--glass-bg:        rgba(255,255,255,0.55)   (dark: rgba(38,38,40,0.75))
--glass-border:    rgba(255,255,255,0.8)    (dark: rgba(255,255,255,0.14))
--glass-blur:      24px
--glass-saturate:  180%
--glass-shadow:    0 2px 16px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04)
```

1. `.liquid-glass` - standard card: `glass-bg`, `blur(24px) saturate(180%)`,
   1px `glass-border`, `radius` corners, layered shadows + a specular top
   gradient (`::before`) and inner edge glow (`::after`).
2. `.glass-elevated` - nav surfaces (top bar, bottom nav, sidebar, modals):
   `blur(60px) saturate(200%)`, bg `rgba(243,242,245,0.95)` light /
   `rgba(19,19,21,0.95)` dark, no border, hairline bottom shadow.
3. `.glass-input` - fields: `rgba(255,255,255,0.5)` + `blur(20px)`, focus ring
   `0 0 0 3px rgba(29,29,31,0.08)`.

## Recreating Liquid Glass in React Native

`backdrop-filter` does not exist in RN; use **`expo-blur`** `BlurView` as the
blurred layer with translucent overlays for tint, border, and the specular
highlight. Build one reusable component and use it everywhere the web uses
`.liquid-glass` / `.glass-elevated`.

```tsx
// components/glass-card.tsx
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { View, useColorScheme, StyleSheet } from "react-native";

export function GlassCard({ children, style, elevated = false }) {
  const dark = useColorScheme() === "dark";
  return (
    <View style={[styles.wrap, { borderRadius: 20 }, style]}>
      <BlurView
        intensity={elevated ? 60 : 24}
        tint={dark ? "dark" : "light"}
        style={StyleSheet.absoluteFill}
      />
      {/* tint over the blur to hit glass-bg opacity */}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: dark ? "rgba(38,38,40,0.55)" : "rgba(255,255,255,0.45)" },
        ]}
      />
      {/* specular highlight (the ::before refraction) */}
      <LinearGradient
        colors={["rgba(255,255,255,0.6)", "rgba(255,255,255,0.05)", "rgba(255,255,255,0.3)"]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={{ padding: 20 }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.6)",
    shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 16,
    shadowOffset: { width: 0, height: 2 },
  },
});
```

Notes / gotchas:
- `overflow: "hidden"` is required so the `BlurView` is clipped to the rounded
  corners.
- Android `BlurView` is weaker; if it looks flat, raise `experimentalBlurMethod`
  (Expo) or fall back to a near-opaque tint (`rgba(...,0.9)`) on Android - the
  web already does this for `glass-elevated` (0.95 opacity).
- No hover states on mobile; replace `:hover` lift with an `active`/press scale
  (`0.97`) using `Pressable` to mirror `.liquid-glass-btn:active`.

## Mesh-gradient background + film grain

The app canvas is `mesh-bg` (five low-opacity radial gradients) over the base
background, plus a 1.8%-opacity film-grain overlay (`body::after`). Reproduce as
an app-root background:

- Mesh: stack `expo-linear-gradient` radial-ish layers, or render the five
  radial gradients via `react-native-svg` `<RadialGradient>` at the exact stops
  from `globals.css` (`.mesh-bg`): blue `rgba(0,113,227,0.08)` @10%10%, purple
  `rgba(147,51,234,0.06)` @90%20%, green `rgba(52,199,89,0.07)` @80%80%, orange
  `rgba(255,149,0,0.05)` @40%90%, indigo `rgba(88,86,214,0.04)` @50%50% (dark
  variants are slightly brighter - see `.dark .mesh-bg`).
- Grain: a tiling SVG/PNG noise image at `opacity 0.018`, `pointerEvents="none"`,
  absolutely filling the root, behind content. Optional but it's part of the look.

## Typography

Fonts (web `layout.tsx`): **Inter** (sans, default), **Source Serif 4** (serif),
**JetBrains Mono** (mono), **Playfair Display** (display). Install via
`@expo-google-fonts/inter`, `@expo-google-fonts/source-serif-4`,
`@expo-google-fonts/jetbrains-mono`, `@expo-google-fonts/playfair-display` +
`expo-font`. Load in the root before hiding the splash.

Common sizes/weights seen across screens (px / weight):
- Page title: 28 / 600, letter-spacing -0.3.
- Big number (net worth, totals): 28 / 600.
- Section header: 17 / 600.
- Body: 14 / 400-500.
- Secondary / caption: 12-13 / 400-500, color muted.
- Tiny labels (nav, chips): 10-11 / 500.

## Component patterns (match exactly)

### Summary card (`dashboard/page.tsx`)
`GlassCard` (rounded 16-20, padding 20). Top row: label (`14`, muted, 500) on
the left, a `36x36` rounded-12 chip `bg rgba(255,255,255,0.5)` holding a `20px`
lucide icon (ink color) on the right. Then the value (`28` / 600, ink). Then a
`12` caption (muted), or a delta line (`+x.x% from last month`).

### Section card with chart
`GlassCard`. Header row: title (`17` / 600) + a right-aligned link
("View all/Manage/All transactions") `12` muted with a `12px` ArrowUpRight, then
the chart below (see the Charts section).

### Progress bar (goals)
Track: height 8, `bg #f5f5f7` (dark: white/10), rounded-full. Fill: `bg #1d1d1f`
(dark: `#f5f5f7`), width = clamped percent, animate width 500ms.

### Quick actions grid
2-col (mobile) grid of `GlassCard` tiles, centered: `40x40` rounded-12 icon chip
+ `12` muted label.

### Buttons (`globals.css` `.liquid-glass-btn*`)
- Default: glass bg, blur(20), 1px glass border, radius 12, label `14`/500.
- Primary: solid `#1d1d1f` (dark `#f5f5f7`), label `14`/600 in inverse color.
- Destructive: solid `#ff3b30` (dark `#ff453a`), white label.
- Press: scale `0.97` + softer shadow.

### Lists / rows
Plain rows on the canvas (not each in glass): icon chip + title/subtitle, value
right-aligned. Group headers use `17`/600. Match each screen's web page.

## Charts (grayscale, exact)

Web charts (`src/components/charts/*`) are **Recharts** with a deliberately
**monochrome grayscale** palette - reproduce that, do not introduce color.

- Allocation (donut): inner radius 35, outer 60, in a 144x144 box, `startAngle
  90 -> endAngle -270`, `paddingAngle` 2 when >1 slice, no stroke, animation off.
  Legend to the right: `10px` dot + name (`12` secondary) + percent (`12`/500 ink).
- Palette light (`COLORS_LIGHT`): `#1d1d1f #6e6e73 #86868b #aeaeb2 #c7c7cc
  #3a3a3c #48484a #636366 #8e8e93 #b0b0b4 #2c2c2e #d1d1d6`.
- Palette dark (`COLORS_DARK`): `#f5f5f7 #aeaeb2 #86868b #6e6e73 #48484a #d1d1d6
  #c7c7cc #98989d #8e8e93 #636366 #e5e5ea #b0b0b4`.
- Tooltip: bg `#ffffff`/`#1c1c1e`, radius 12, `12px`, hairline border, soft
  shadow; values via `useCurrency().formatCompact`.

Library: use **victory-native** (Skia) for pie/line/bar; it can match these
dims and colors. (`react-native-gifted-charts` is an acceptable alternative but
pick ONE - see `docs/overview/02-tech-stack.md`.) Empty states mirror the web
("Add assets to see allocation", muted `14`, centered in a 192px box).

## Icons

Same set as web: **lucide-react-native** (web uses `lucide-react`). Default
`strokeWidth={1.5}`; sizes 18-22 per context. Icon names map 1:1 (e.g.
`LayoutDashboard`, `Wallet`, `ArrowUpDown`, `CreditCard`, `MoreHorizontal`,
`TrendingUp`, `Target`, `Repeat`, `HandCoins`, `Camera`, `Heart`, `PiggyBank`,
`Users`, `Settings`, `Calculator`).

## Dark mode

Driven by `useColorScheme()` + a persisted user choice (light/dark/system) in
SecureStore/AsyncStorage, mirroring the web theme-init. Every token above has a
dark value; `BlurView` `tint` and the tint overlays switch on scheme.

## DoD

A screen rendered natively is visually indistinguishable (tokens, glass, type,
spacing) from the same web screen in both light and dark mode.
