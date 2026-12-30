// Date picker helpers: parsing, display, month layout and month stepping.
import { addMonths, formatDay, monthGrid, parseISO, toISO } from "./calendar.ts"
let bad = 0
const ok = (n: string, c: boolean) => { console.log((c ? "pass " : "FAIL ") + n); if (!c) bad++ }
ok("round trip", toISO(2026, 11, 31) === "2026-12-31" && parseISO("2026-12-31")?.month === 11)
ok("rejects bad dates", !parseISO("") && !parseISO("2026-02-30") && !parseISO("26-1-1"))
ok("display", formatDay("2026-12-31") === "31 Dec 2026" && formatDay("") === "")
const dec = monthGrid(2026, 11)
ok("Dec 2026 starts on Tuesday", dec[0].join() === ",,1,2,3,4,5" && dec.flat().filter(Boolean).length === 31)
ok("full weeks", monthGrid(2028, 1).every((w) => w.length === 7) && monthGrid(2028, 1).flat().includes(29))
ok("steps across years", addMonths(2026, 11, 1).year === 2027 && addMonths(2026, 11, 1).month === 0 && addMonths(2026, 0, -1).month === 11 && addMonths(2026, 5, -12).year === 2025)
process.exit(bad ? 1 : 0)
