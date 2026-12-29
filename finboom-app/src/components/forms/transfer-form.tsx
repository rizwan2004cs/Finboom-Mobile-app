// Move money between two of your own accounts, or pay a credit card bill. Writes the legs produced by
// lib/accounts/account-actions.ts and deletes the ones already written if a later leg fails, so a
// transfer is never left one-sided.

import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import * as Crypto from "expo-crypto"
import { FormSheet } from "@/components/ui/form-sheet"
import { Field, TextField, ChipGrid } from "@/components/ui/field"
import { useToast } from "@/components/toast"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { deleteRow, insertRow } from "@/lib/offline"
import { buildTransfer, todayLocalISO } from "@/lib/accounts/account-actions"
import { cashAndBankAccounts, isCreditCard } from "@/lib/finance/accounts"
import type { Account, Transaction } from "@/lib/types"

export function TransferForm({
  visible,
  onClose,
  accounts,
  transactions,
  defaultFromId,
  defaultToId,
  defaultAmountInr,
}: {
  visible: boolean
  onClose: () => void
  accounts: Account[]
  transactions: Transaction[]
  defaultFromId?: string
  defaultToId?: string
  /** Prefilled amount in INR, e.g. a card's outstanding balance. */
  defaultAmountInr?: number
}) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { symbol, currency, toINR, convert } = useCurrency()
  const qc = useQueryClient()
  const toast = useToast()

  const [form, setForm] = useState(() => {
    const known = (id?: string) => (id && accounts.some((a) => a.id === id) ? id : "")
    const toId = known(defaultToId)
    const fromId =
      known(defaultFromId) ||
      // Paying a card: default the source to the first cash or bank account.
      (toId ? cashAndBankAccounts(accounts).find((a) => a.id !== toId)?.id : undefined) ||
      accounts.find((a) => a.id !== toId)?.id ||
      ""
    const to = toId || accounts.find((a) => a.id !== fromId)?.id || ""
    const amount =
      defaultAmountInr && defaultAmountInr > 0 ? String(Math.round(convert(defaultAmountInr) * 100) / 100) : ""
    return { fromId, toId: to, amount, date: todayLocalISO(), note: "" }
  })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const set = (patch: Partial<typeof form>) => {
    setError(null)
    setForm((f) => ({ ...f, ...patch }))
  }

  const toAccount = accounts.find((a) => a.id === form.toId)
  const payingCard = !!toAccount && isCreditCard(toAccount)
  const options = accounts.map((a) => ({ id: a.id, label: isCreditCard(a) ? `${a.name} (card)` : a.name }))

  const onSubmit = async () => {
    if (!user || !activeProfile) return
    const built = buildTransfer({
      accounts,
      fromId: form.fromId,
      toId: form.toId,
      amount: form.amount,
      date: form.date,
      note: form.note,
      toInr: (n) => toINR(n, currency),
      transactions,
      userId: user.id,
      profileId: activeProfile.id,
      groupId: Crypto.randomUUID(),
    })
    if ("error" in built) {
      setError(built.error)
      return
    }
    setSaving(true)
    const created: string[] = []
    for (const leg of built.legs) {
      const res = await insertRow<Transaction>("transactions", leg as unknown as Record<string, unknown>)
      if (res.error) {
        for (const id of created) await deleteRow("transactions", id)
        setSaving(false)
        setError(res.error)
        return
      }
      if (res.data?.id) created.push(res.data.id)
    }
    setSaving(false)
    qc.invalidateQueries({ queryKey: ["transactions"] })
    toast.success(payingCard ? "Card bill paid" : "Transfer saved")
    onClose()
  }

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={payingCard ? "Pay card bill" : "Transfer money"}
      submitLabel={payingCard ? "Pay bill" : "Transfer"}
      submitting={saving}
      submitDisabled={!form.amount}
      onSubmit={onSubmit}
      error={error}
    >
      <Field label="From">
        <ChipGrid options={options} value={form.fromId} onChange={(id) => set({ fromId: id })} />
      </Field>
      <Field label="To">
        <ChipGrid options={options} value={form.toId} onChange={(id) => set({ toId: id })} />
      </Field>
      <Field label={`Amount (${symbol})`}>
        <TextField
          value={form.amount}
          onChangeText={(v) => set({ amount: v })}
          placeholder="0"
          keyboardType="decimal-pad"
          big
        />
      </Field>
      <Field label="Date" hint="Format: YYYY-MM-DD">
        <TextField value={form.date} onChangeText={(v) => set({ date: v })} placeholder="2026-12-30" />
      </Field>
      <Field label="Note (optional)">
        <TextField value={form.note} onChangeText={(v) => set({ note: v })} placeholder="e.g. Rent share" />
      </Field>
    </FormSheet>
  )
}
