// Add/Edit monthly Budget sheet. Mirrors the web budget page form.

import { useState } from "react"
import { FormSheet } from "@/components/ui/form-sheet"
import { Field, TextField, Dropdown } from "@/components/ui/field"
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
  month: shownMonth,
  taken = [],
}: {
  visible: boolean
  onClose: () => void
  editing?: Budget | null
  /** The month being viewed: new budgets land there. */
  month: string
  /** Categories that already have a budget that month. */
  taken?: string[]
}) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const insert = useInsertMutation<Budget>("budgets", { successMessage: "Budget set" })
  const update = useUpdateMutation<Budget>("budgets", { successMessage: "Budget updated" })
  const del = useDeleteMutation("budgets", { successMessage: "Budget removed" })

  const [category, setCategory] = useState(editing?.category ?? CATEGORY_OPTIONS.find((c) => !taken.includes(c.id))?.id ?? "")
  const [amount, setAmount] = useState(editing?.amount?.toString() ?? "")
  const month = editing?.month ?? shownMonth
  const options = CATEGORY_OPTIONS.filter((c) => (editing ? c.id === editing.category : !taken.includes(c.id)))

  const submitting = insert.isPending || update.isPending

  const onSubmit = async () => {
    if (!user || !activeProfile || !category || !(parseFloat(amount) > 0)) return
    const data = {
      user_id: user.id,
      profile_id: activeProfile.id,
      month,
      category,
      amount: parseFloat(amount) || 0,
    }
    const res = editing ? await update.mutateAsync({ id: editing.id, data }) : await insert.mutateAsync(data)
    if (!res.error) onClose()
  }

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={editing ? "Edit Budget" : "Add Budget"}
      submitLabel={editing ? "Update" : "Set Budget"}
      submitting={submitting}
      submitDisabled={!category || !(parseFloat(amount) > 0)}
      onSubmit={onSubmit}
      onDelete={editing ? async () => { const res = await del.mutateAsync(editing.id); if (!res.error) onClose() } : undefined}
    >
      <Field label="Category">
        <Dropdown options={options} value={category} onChange={setCategory} />
      </Field>
      <Field label="Monthly Limit (₹)">
        <TextField value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" />
      </Field>
    </FormSheet>
  )
}
