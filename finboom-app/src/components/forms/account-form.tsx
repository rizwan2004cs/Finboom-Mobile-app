// Add / edit a cash, bank or credit-card account. All the rules live in lib/accounts/account-actions.ts.

import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { FormSheet } from "@/components/ui/form-sheet"
import { Field, TextField, Segmented } from "@/components/ui/field"
import { useToast } from "@/components/toast"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { insertRow, updateRow } from "@/lib/offline"
import { buildAccountData, todayLocalISO } from "@/lib/accounts/account-actions"
import type { Account } from "@/lib/types"

const TYPES: { value: Account["type"]; label: string }[] = [
  { value: "bank", label: "Bank" },
  { value: "cash", label: "Cash" },
  { value: "credit_card", label: "Credit card" },
]

export function AccountForm({
  visible,
  onClose,
  editing,
}: {
  visible: boolean
  onClose: () => void
  editing?: Account | null
}) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { symbol, currency, toINR, convert } = useCurrency()
  const qc = useQueryClient()
  const toast = useToast()

  // Stored amounts are INR; the field is in the display currency. Keep the prefilled string so an
  // untouched field saves the ORIGINAL stored value. Cards store what is owed as a negative number
  // and show it positive.
  const [initialOpening] = useState(() =>
    editing ? String(Math.round(convert(Math.abs(Number(editing.opening_balance))) * 100) / 100) : "",
  )
  const [form, setForm] = useState({
    name: editing?.name ?? "",
    type: (editing?.type ?? "bank") as Account["type"],
    openingBalance: initialOpening,
    openingDate: editing?.opening_date ?? todayLocalISO(),
    creditLimit: editing?.credit_limit ? String(Math.round(convert(Number(editing.credit_limit)) * 100) / 100) : "",
    billDueDay: editing?.bill_due_day ? String(editing.bill_due_day) : "",
  })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const set = (patch: Partial<typeof form>) => {
    setError(null)
    setForm((f) => ({ ...f, ...patch }))
  }
  const isCard = form.type === "credit_card"

  const onSubmit = async () => {
    if (!user || !activeProfile) return
    const built = buildAccountData(form, {
      account: editing,
      initialOpening,
      toInr: (n) => toINR(n, currency),
    })
    if ("error" in built) {
      setError(built.error)
      return
    }
    setSaving(true)
    const res = editing
      ? await updateRow("accounts", editing.id, { ...built.data })
      : await insertRow("accounts", { ...built.data, user_id: user.id, profile_id: activeProfile.id })
    setSaving(false)
    if (res.error) {
      setError(res.error)
      return
    }
    qc.invalidateQueries({ queryKey: ["accounts"] })
    toast.success(editing ? "Account updated" : "Account added")
    onClose()
  }

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={editing ? "Edit account" : "Add account"}
      submitLabel={editing ? "Update" : "Add account"}
      submitting={saving}
      submitDisabled={!form.name.trim()}
      onSubmit={onSubmit}
      error={error}
    >
      <Field label="Name">
        <TextField value={form.name} onChangeText={(v) => set({ name: v })} placeholder="e.g. SBI savings" />
      </Field>
      <Field label="Type">
        <Segmented value={form.type} options={TYPES} onChange={(v) => set({ type: v })} />
      </Field>
      <Field
        label={isCard ? `Amount owed on the as-of date (${symbol})` : `Opening balance (${symbol})`}
        hint={isCard ? "What you already owed before you started tracking. Leave blank if nothing." : "What was in the account on the as-of date."}
      >
        <TextField
          value={form.openingBalance}
          onChangeText={(v) => set({ openingBalance: v })}
          placeholder="0"
          keyboardType="decimal-pad"
        />
      </Field>
      <Field label="As-of date" hint="Format: YYYY-MM-DD. Transactions before this date are not counted.">
        <TextField value={form.openingDate} onChangeText={(v) => set({ openingDate: v })} placeholder="2026-01-01" />
      </Field>
      {isCard && (
        <>
          <Field label={`Credit limit (${symbol}, optional)`}>
            <TextField
              value={form.creditLimit}
              onChangeText={(v) => set({ creditLimit: v })}
              placeholder="e.g. 50000"
              keyboardType="decimal-pad"
            />
          </Field>
          <Field label="Bill due day (optional)" hint="Day of the month, 1 to 31.">
            <TextField
              value={form.billDueDay}
              onChangeText={(v) => set({ billDueDay: v })}
              placeholder="e.g. 22"
              keyboardType="number-pad"
            />
          </Field>
        </>
      )}
    </FormSheet>
  )
}
