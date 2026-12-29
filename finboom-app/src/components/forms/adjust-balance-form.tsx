// "Adjust balance": add or reduce money to bring an account in line with reality. Stored as one
// adjustment transaction that moves the balance without counting as income or spending. For a card the
// labels flip to "dues" terms; the stored meaning is the same.

import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { FormSheet } from "@/components/ui/form-sheet"
import { Field, TextField, Segmented } from "@/components/ui/field"
import { useToast } from "@/components/toast"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { insertRow } from "@/lib/offline"
import { buildAdjustment, todayLocalISO } from "@/lib/accounts/account-actions"
import { formatLedgerBalance, isCreditCard } from "@/lib/finance/accounts"
import type { Account } from "@/lib/types"

type Mode = "add" | "reduce"

export function AdjustBalanceForm({
  visible,
  onClose,
  account,
  currentBalance,
}: {
  visible: boolean
  onClose: () => void
  account: Account
  currentBalance: number
}) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { symbol, currency, toINR, formatCurrency } = useCurrency()
  const qc = useQueryClient()
  const toast = useToast()
  const card = isCreditCard(account)

  // Reconciling a card statement usually means more dues were found.
  const [mode, setMode] = useState<Mode>(card ? "reduce" : "add")
  const [amount, setAmount] = useState("")
  const [date, setDate] = useState(todayLocalISO())
  const [note, setNote] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const amountNum = parseFloat(amount)
  const amountInr = Number.isFinite(amountNum) && amountNum > 0 ? Math.round(toINR(amountNum, currency) * 100) / 100 : 0
  const newBalance = currentBalance + (mode === "add" ? amountInr : -amountInr)
  const label = (n: number) => formatLedgerBalance(card, n, formatCurrency)

  const options: { value: Mode; label: string }[] = card
    ? [
        { value: "reduce", label: "Dues went up" },
        { value: "add", label: "Dues went down" },
      ]
    : [
        { value: "add", label: "Add money" },
        { value: "reduce", label: "Reduce money" },
      ]

  const onSubmit = async () => {
    if (!user || !activeProfile) return
    const built = buildAdjustment({
      account,
      mode,
      amount,
      date,
      note,
      toInr: (n) => toINR(n, currency),
      userId: user.id,
      profileId: activeProfile.id,
    })
    if ("error" in built) {
      setError(built.error)
      return
    }
    setSaving(true)
    const res = await insertRow("transactions", built.row as unknown as Record<string, unknown>)
    setSaving(false)
    if (res.error) {
      setError(res.error)
      return
    }
    qc.invalidateQueries({ queryKey: ["transactions"] })
    toast.success("Balance adjusted")
    onClose()
  }

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={`Adjust ${account.name}`}
      submitLabel="Save adjustment"
      submitting={saving}
      submitDisabled={!amount}
      onSubmit={onSubmit}
      error={error}
    >
      <Field label={card ? "Outstanding now" : "Current balance"}>
        <TextField value={label(currentBalance)} onChangeText={() => {}} />
      </Field>
      <Segmented value={mode} options={options} onChange={(v) => { setMode(v); setError(null) }} />
      <Field label={`Amount (${symbol})`}>
        <TextField
          value={amount}
          onChangeText={(v) => { setAmount(v); setError(null) }}
          placeholder="0"
          keyboardType="decimal-pad"
          big
        />
      </Field>
      {amountInr > 0 && <Field label={card ? "Outstanding after" : "Balance after"}><TextField value={label(newBalance)} onChangeText={() => {}} /></Field>}
      <Field label="Date" hint="Format: YYYY-MM-DD">
        <TextField value={date} onChangeText={(v) => { setDate(v); setError(null) }} placeholder="2026-12-30" />
      </Field>
      <Field label="Note (optional)">
        <TextField value={note} onChangeText={setNote} placeholder="e.g. Cash counted" />
      </Field>
    </FormSheet>
  )
}
