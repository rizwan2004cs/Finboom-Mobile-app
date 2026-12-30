// Which point or slice of a chart is under the finger. Pure maths, so it can be tested without a screen.

/** Index of the point nearest to x, for `count` points spread evenly between `pad` and `width - pad`. */
export function nearestPoint(x: number, count: number, width: number, pad: number): number {
  if (count < 2) return 0
  const step = (width - pad * 2) / (count - 1)
  return Math.min(count - 1, Math.max(0, Math.round((x - pad) / step)))
}

/** Index of the slice at (x, y) in a donut drawn clockwise from the top, or null off the ring. */
export function sliceAt(x: number, y: number, values: number[], size: number, strokeWidth: number, slack = 8): number | null {
  const dx = x - size / 2
  const dy = y - size / 2
  const distance = Math.hypot(dx, dy)
  if (distance > size / 2 + slack || distance < size / 2 - strokeWidth - slack) return null
  const total = values.reduce((s, v) => s + Math.max(0, v), 0)
  if (total <= 0) return null
  const turn = ((Math.atan2(dx, -dy) / (2 * Math.PI)) + 1) % 1
  let end = 0
  let last: number | null = null
  for (let i = 0; i < values.length; i++) {
    if (values[i] <= 0) continue
    end += values[i] / total
    last = i
    if (turn < end) return i
  }
  return last
}
