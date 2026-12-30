// Turning what is typed in a number field into a value, and stored rupees into field text.
// Stored amounts are always INR; forms that show the display currency convert on the way in and out.

/** Clean typed or pasted number text: "1,50,000" -> "150000", "₹ 500" -> "500". */
export function cleanNumberText(text: string): string {
  let s = text.replace(/[^\d.,-]/g, "")
  const minus = s.startsWith("-") ? "-" : ""
  s = s.replace(/-/g, "")
  // Commas are only ever grouping here (1,50,000), as in the website's number fields.
  s = s.replace(/,/g, "")
  const dot = s.indexOf(".")
  if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "")
  return minus + s
}

export const round2 = (n: number) => Math.round(n * 100) / 100

/** Stored INR as field text in the display currency. */
export const amountToField = (inr: number | null | undefined, convert: (inr: number) => number) =>
  inr == null ? "" : String(round2(convert(Number(inr))))

/**
 * Field text back to INR. When the field still holds what it was filled with, the stored amount is
 * returned as it was: converting a rounded figure back would shift it slightly. NaN if not a number.
 */
export function fieldToInr(
  text: string,
  toInr: (amount: number) => number,
  untouched?: { text: string; inr: number | null | undefined },
): number {
  if (untouched?.inr != null && text === untouched.text) return Number(untouched.inr)
  const n = parseFloat(text)
  return Number.isFinite(n) ? round2(toInr(n)) : NaN
}
