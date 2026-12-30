// Add/Edit Liability sheet. Mirrors the web liabilities page form.

import { useState } from "react"
import { FormSheet } from "@/components/ui/form-sheet"
import { DateInput, Field, TextField, Dropdown } from "@/components/ui/field"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useInsertMutation, useUpdateMutation, useDeleteMutation } from "@/hooks/use-offline-mutation"
import { LIABILITY_TYPES } from "@/lib/constants"
import type { Liability } from "@/lib/types"


export function LiabilityForm({
  visible,
  onClose,
  editing,
}: {
  visible: boolean
  onClose: () => void
  editing?: Liability | null
}) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const insert = useInsertMutation<Liability>("liabilities", { successMessage: "Liability added" })
  const update = useUpdateMutation<Liability>("liabilities", { successMessage: "Liability updated" })
  const del = useDeleteMutation("liabilities", { successMessage: "Liability deleted" })

  const [name, setName] = useState(editing?.name ?? "")
  const [liabilityType, setLiabilityType] = useState(editing?.liability_type ?? "home_loan")
  const [outstanding, setOutstanding] = useState(editing?.outstanding_amount?.toString() ?? "")
  const [original, setOriginal] = useState(editing?.original_amount?.toString() ?? "")
  const [rate, setRate] = useState(editing?.interest_rate?.toString() ?? "")
  const [emi, setEmi] = useState(editing?.emi_amount?.toString() ?? "")
  const [notes, setNotes] = useState(editing?.notes ?? "")

  const [startDate, setStartDate] = useState(editing?.start_date ?? "")
  const [endDate, setEndDate] = useState(editing?.end_date ?? "")
  // "Credit Card Debt" is only for old rows: cards are tracked in Cash & Bank now.
  const typeOptions = LIABILITY_TYPES.filter((x) => !("legacy" in x && x.legacy) || x.id === editing?.liability_type).map((x) => ({ id: x.id as string, label: x.label as string }))
  const submitting = insert.isPending || update.isPending

  const onSubmit = async () => {
    if (!user || !activeProfile || !name || !outstanding) return
    const data = {
      user_id: user.id,
      profile_id: activeProfile.id,
      name,
      liability_type: liabilityType,
      outstanding_amount: parseFloat(outstanding) || 0,
      original_amount: parseFloat(original) || 0,
      interest_rate: parseFloat(rate) || 0,
      emi_amount: emi ? parseFloat(emi) : null,
      start_date: startDate || null,
      end_date: endDate || null,
      currency: "INR",
      notes: notes || null,
      updated_at: new Date().toISOString(),
    }
    const res = editing ? await update.mutateAsync({ id: editing.id, data }) : await insert.mutateAsync(data)
    if (!res.error) onClose()
  }

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={editing ? "Edit Liability" : "Add Liability"}
      submitLabel={editing ? "Update" : "Add Liability"}
      submitting={submitting}
      submitDisabled={!name || !outstanding}
      onSubmit={onSubmit}
      onDelete={editing ? async () => { const res = await del.mutateAsync(editing.id); if (!res.error) onClose() } : undefined}
    >
      <Field label="Name">
        <TextField value={name} onChangeText={setName} placeholder="e.g. HDFC Home Loan" />
      </Field>
      <Field label="Type">
        <Dropdown options={typeOptions} value={liabilityType} onChange={setLiabilityType} />
      </Field>
      <Field label="Outstanding Amount (₹)">
        <TextField value={outstanding} onChangeText={setOutstanding} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      <Field label="Original Amount (₹)">
        <TextField value={original} onChangeText={setOriginal} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      <Field label="Interest Rate (% p.a.)">
        <TextField value={rate} onChangeText={setRate} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      <Field label="EMI (₹, optional)">
        <TextField value={emi} onChangeText={setEmi} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      <Field label="Start Date (optional)">
        <DateInput value={startDate} onChange={setStartDate} optional />
      </Field>
      <Field label="End Date (optional)">
        <DateInput value={endDate} onChange={setEndDate} optional />
      </Field>
      <Field label="Notes (optional)">
        <TextField value={notes} onChangeText={setNotes} placeholder="Any additional details..." multiline />
      </Field>
    </FormSheet>
  )
}
