/** The expense must fall in the month being marked, or it would count against this month instead: today
 *  when that is the month, else the debit day (clamped to the month's length). Same rule as the website. */
export function sipPaidDate(sipDay: number, monthKey: string, today: string): string {
  if (today.startsWith(monthKey)) return today
  const [y, m] = monthKey.split("-").map(Number)
  return `${monthKey}-${String(Math.min(sipDay, new Date(y, m, 0).getDate())).padStart(2, "0")}`
}
