// Pure date helpers for the date picker. Dates are local calendar days as "YYYY-MM-DD".

export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
export const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"]

const pad = (n: number) => String(n).padStart(2, "0")

export const toISO = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`

/** Parts of a real calendar date, or null for anything else ("", "2026-02-30"). Month is 0-based. */
export function parseISO(value: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return null
  const [year, month, day] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])]
  const d = new Date(year, month, day)
  return d.getFullYear() === year && d.getMonth() === month && d.getDate() === day ? { year, month, day } : null
}

/** "31 Dec 2026", or "" when there is no valid date. */
export function formatDay(value: string): string {
  const p = parseISO(value)
  return p ? `${p.day} ${MONTHS[p.month].slice(0, 3)} ${p.year}` : ""
}

/** The month as weeks of seven, Sunday first; null pads the days outside the month. */
export function monthGrid(year: number, month: number): (number | null)[][] {
  const lead = new Date(year, month, 1).getDay()
  const days = new Date(year, month + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7))
}

export function addMonths(year: number, month: number, by: number): { year: number; month: number } {
  const total = year * 12 + month + by
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 }
}
