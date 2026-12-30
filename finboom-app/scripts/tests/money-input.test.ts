import { amountToField, cleanNumberText, fieldToInr } from "@/lib/money-input"
import { parseAmount } from "@/lib/import/parse-amount"

import { sipPaidDate } from "@/lib/finance/sip-date"

let failed = 0
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = Object.is(got, want)
  if (!ok) failed++
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` got ${got} want ${want}`}`)
}
eq("indian grouping", cleanNumberText("1,50,000"), "150000")
eq("western grouping with decimals", cleanNumberText("1,234,567.50"), "1234567.50")
eq("four digits", cleanNumberText("1,500"), "1500")
eq("comma while typing", cleanNumberText("1,"), "1")
eq("symbol", cleanNumberText("₹ 500"), "500")
eq("typing a dot", cleanNumberText("12."), "12.")
eq("two dots", cleanNumberText("1.2.3"), "1.23")
eq("minus kept", cleanNumberText("-200"), "-200")
const usd = 0.01
eq("shown in dollars", amountToField(10000, (n) => n * usd), "100")
eq("dollars saved as rupees", fieldToInr("100", (n) => n / usd), 10000)
eq("untouched keeps the stored amount", fieldToInr("1.23", (n) => n / usd, { text: "1.23", inr: 123.45 }), 123.45)
eq("empty is not a number", fieldToInr("", (n) => n), NaN)
eq("import lakh", parseAmount("45 Lakh"), 4500000)
eq("import crore", parseAmount("1.2 Cr"), 12000000)
eq("import credit marker", parseAmount("1,234cr"), 1234)
eq("SIP paid this month", sipPaidDate(5, "2026-12", "2026-12-31"), "2026-12-31")
eq("SIP for a past month", sipPaidDate(31, "2026-11", "2026-12-31"), "2026-11-30")
process.exit(failed ? 1 : 0)
