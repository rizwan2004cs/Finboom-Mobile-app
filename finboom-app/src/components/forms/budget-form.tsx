// Add/Edit monthly Budget sheet. Mirrors the web budget page form.

import { useState } from "react"
import { FormSheet } from "@/components/ui/form-sheet"
import { Field, TextField, ChipGrid } from "@/components/ui/field"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useInsertMutation, useUpdateMutation, useDeleteMutation } from "@/hooks/use-offline-mutation"
import { EXPENSE_CATEGORIES } from "@/lib/constants"
import type { Budget } from "@/lib/types"

const CATEGORY_OPTIONS = EXPENSE_CATEGORIES.map((c) => ({ id: c.id, label: c.label }))

function currentMonthKey() {
  return new Date().toISOString().slice(0, 7) // YYYY-MM
}

export function BudgetForm({
  visible,
  onClose,
  editing,
}: {
  visible: boolean
  onClose: () => void
  editing?: Budget | null
}) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const insert = useInsertMutation<Budget>("budgets", { successMessage: "Budget set" })
  const update = useUpdateMutation<Budget>("budgets", { successMessage: "Budget updated" })
  const del = useDeleteMutation("budgets", { successMessage: "Budget removed" })

  const [category, setCategory] = useState(editing?.category ?? "groceries")
  const [amount, setAmount] = useState(editing?.amount?.toString() ?? "")
  const [month, setMonth] = useState(editing?.month ?? currentMonthKey())

  const submitting = insert.isPending || update.isPending

  const onSubmit = async () => {
    if (!user || !activeProfile || !amount) return
    const data = {
      user_id: user.id,
      profile_id: activeProfile.id,
      month,
      category,
      amount: parseFloat(amount) || 0,
    }
    if (editing) await update.mutateAsync({ id: editing.id, data })
    else await insert.mutateAsync(data)
    onClose()
  }

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={editing ? "Edit Budget" : "Add Budget"}
      submitLabel={editing ? "Update" : "Set Budget"}
      submitting={submitting}
      submitDisabled={!amount}
      onSubmit={onSubmit}
      onDelete={editing ? async () => { await del.mutateAsync(editing.id); onClose() } : undefined}
    >
      <Field label="Category">
        <ChipGrid options={CATEGORY_OPTIONS} value={category} onChange={setCategory} />
      </Field>
      <Field label="Monthly Limit">
        <TextField value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      <Field label="Month" hint="Format: YYYY-MM">
        <TextField value={month} onChangeText={setMonth} placeholder="2026-06" />
      </Field>
    </FormSheet>
  )
}
