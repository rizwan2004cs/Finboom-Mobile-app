// Chart colours for FinBoom: the product's own two colours and nothing else.
//
// The largest series takes the saffron accent and the rest step down through slate, the interface ink. A chart
// then looks like part of the app, and green and red stay reserved for gains and losses. Steps differ in
// lightness, so they survive colour blindness and greyscale. Colour is still the secondary channel: every
// chart lists its series with names and values, largest first.

export const CHART_SERIES = [
  "#B8560F", // saffron, the accent
  "#1E2A36", // ink
  "#4F6273",
  "#7C8D9C",
  "#9FADB9",
  "#BAC5CE",
  "#CFD7DD",
  "#DFE4E8",
] as const

// On dark surfaces the ink steps run from light to dark.
export const CHART_SERIES_DARK = [
  "#E0873C",
  "#E8EDF2",
  "#B4C0CB",
  "#8896A3",
  "#687682",
  "#515D68",
  "#404A54",
  "#333C45",
] as const

/** Series colour by index, wrapping when a chart has more series than steps. */
export function seriesColor(index: number, dark = false): string {
  const scale = dark ? CHART_SERIES_DARK : CHART_SERIES
  return scale[index % scale.length]
}
