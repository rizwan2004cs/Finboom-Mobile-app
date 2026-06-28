// Add/Edit SIP sheet. Mirrors the web AddSipModal.

import { useState } from "react"
import { FormSheet } from "@/components/ui/form-sheet"
import { Field, TextField, Toggle } from "@/components/ui/field"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { useInsertMutation, useUpdateMutation, useDeleteMutation } from "@/hooks/use-offline-mutation"
import type { Sip } from "@/lib/types"

export function SipForm({
  visible,
  onClose,
  editing,
}: {
  visible: boolean
  onClose: () => void
  editing?: Sip | null
}) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { symbol } = useCurrency()
  const insert = useInsertMutation<Sip>("sips", { successMessage: "SIP added" })
  const update = useUpdateMutation<Sip>("sips", { successMessage: "SIP updated" })
  const del = useDeleteMutation("sips", { successMessage: "SIP deleted" })

  const [name, setName] = useState(editing?.name ?? "")
  const [fundName, setFundName] = useState(editing?.fund_name ?? "")
  const [amount, setAmount] = useState(editing?.amount?.toString() ?? "")
  const [sipDay, setSipDay] = useState(editing?.sip_day?.toString() ?? "1")
  const [active, setActive] = useState(editing?.active ?? true)
  const [reminder, setReminder] = useState(editing?.reminder_enabled ?? true)
  const [notes, setNotes] = useState(editing?.notes ?? "")

  const submitting = insert.isPending || update.isPending

  const onSubmit = async () => {
    if (!user || !activeProfile || !name || !amount) return
    const day = Math.min(31, Math.max(1, parseInt(sipDay, 10) || 1))
    const data = {
      user_id: user.id,
      profile_id: activeProfile.id,
      name,
      fund_name: fundName || null,
      amount: parseFloat(amount) || 0,
      sip_day: day,
      active,
      reminder_enabled: reminder,
      notes: notes || null,
      currency: "INR",
      updated_at: new Date().toISOString(),
    }
    if (editing) await update.mutateAsync({ id: editing.id, data })
    else await insert.mutateAsync(data)
    onClose()
  }

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={editing ? "Edit SIP" : "Add SIP"}
      submitLabel={editing ? "Update" : "Add SIP"}
      submitting={submitting}
      submitDisabled={!name || !amount}
      onSubmit={onSubmit}
      onDelete={editing ? async () => { await del.mutateAsync(editing.id); onClose() } : undefined}
    >
      <Field label="SIP Name">
        <TextField value={name} onChangeText={setName} placeholder="e.g. Monthly Index SIP" />
      </Field>
      <Field label="Fund Name (optional)">
        <TextField value={fundName} onChangeText={setFundName} placeholder="e.g. UTI Nifty 50 Index Fund" />
      </Field>
      <Field label={`Amount (${symbol})`}>
        <TextField value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      <Field label="Day of month" hint="Days after the 28th fall back to the last day in shorter months.">
        <TextField value={sipDay} onChangeText={setSipDay} placeholder="1" keyboardType="number-pad" />
      </Field>
      <Toggle label="Active" description="Counts toward your monthly total" value={active} onValueChange={setActive} />
      <Toggle label="Reminders" description="Notification before the SIP date" value={reminder} onValueChange={setReminder} />
      <Field label="Notes (optional)">
        <TextField value={notes} onChangeText={setNotes} placeholder="Any additional details..." multiline />
      </Field>
    </FormSheet>
  )
}
