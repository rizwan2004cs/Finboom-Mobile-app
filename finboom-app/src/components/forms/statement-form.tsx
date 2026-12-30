// Statement as a PDF for a period: every transaction, or one account with its running balance.

import { useState } from "react"
import { FormSheet } from "@/components/ui/form-sheet"
import { ChipGrid, Field, TextField } from "@/components/ui/field"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { isValidISODate, todayLocalISO } from "@/lib/accounts/account-actions"
import { isCreditCard } from "@/lib/finance/accounts"
import { buildStatement, statementHtml } from "@/lib/finance/statement"
import { fetchTable } from "@/lib/offline"
import { sharePdf } from "@/lib/share-file"
import type { Account, Transaction } from "@/lib/types"

type Preset = "week" | "month" | "last" | "all" | "custom"
const PRESETS: { id: Preset; label: string }[] = [
  { id: "week", label: "This week" }, { id: "month", label: "This month" }, { id: "last", label: "Last month" },
  { id: "all", label: "All time" }, { id: "custom", label: "Custom dates" },
]

function rangeOf(preset: Preset, today: string): [string, string] {
  const now = new Date(`${today}T00:00:00`)
  const day = (y: number, m: number, d: number) => todayLocalISO(new Date(y, m, d))
  if (preset === "week") return [day(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)), today]
  if (preset === "month") return [`${today.slice(0, 7)}-01`, today]
  if (preset === "last") return [day(now.getFullYear(), now.getMonth() - 1, 1), day(now.getFullYear(), now.getMonth(), 0)]
  return ["0000-01-01", today]
}

export function StatementForm({ accounts, accountId: initial = "", onClose }: { accounts: Account[]; accountId?: string; onClose: () => void }) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const today = todayLocalISO()
  const [accountId, setAccountId] = useState(initial)
  const [preset, setPreset] = useState<Preset>("month")
  const [customFrom, setCustomFrom] = useState(`${today.slice(0, 7)}-01`)
  const [customTo, setCustomTo] = useState(today)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async () => {
    if (!user || !activeProfile) return
    const [from, to] = preset === "custom" ? [customFrom, customTo] : rangeOf(preset, today)
    if (preset === "custom" && (!isValidISODate(from) || !isValidISODate(to) || from > to)) return setError("Pick a valid from and to date.")
    setError(null)
    setBusy(true)
    try {
      const mine = (await fetchTable<Transaction>("transactions", user.id)).filter((x) => x.profile_id === activeProfile.id)
      const account = accounts.find((a) => a.id === accountId)
      const statement = buildStatement(mine, from, to, account)
      const nice = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
      const period = `${nice(preset === "all" ? statement.rows[0]?.date ?? to : from)} to ${nice(to)}`
      await sharePdf(`FinBoom-${account?.name ?? "transactions"}-statement-${to}.pdf`, statementHtml(statement, activeProfile.name, period))
      onClose()
    } catch {
      setError("Couldn't create the statement. Try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <FormSheet visible onClose={onClose} title="Download Statement" submitLabel="Create PDF" submitting={busy} onSubmit={onSubmit} error={error}>
      <Field label="Account">
        <ChipGrid
          options={[{ id: "", label: "All transactions" }, ...accounts.map((a) => ({ id: a.id, label: isCreditCard(a) ? `${a.name} (card)` : a.name }))]}
          value={accountId}
          onChange={setAccountId}
        />
      </Field>
      <Field label="Duration"><ChipGrid options={PRESETS} value={preset} onChange={setPreset} /></Field>
      {preset === "custom" && (
        <>
          <Field label="From" hint="Format: YYYY-MM-DD"><TextField value={customFrom} onChangeText={setCustomFrom} placeholder="2026-12-01" /></Field>
          <Field label="To" hint="Format: YYYY-MM-DD"><TextField value={customTo} onChangeText={setCustomTo} placeholder="2026-12-31" /></Field>
        </>
      )}
    </FormSheet>
  )
}
