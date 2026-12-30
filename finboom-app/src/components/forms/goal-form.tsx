// Add/Edit Goal sheet, including optional linked assets. Mirrors the web goals
// page form.

import { useState } from "react"
import { FormSheet } from "@/components/ui/form-sheet"
import { DateInput, Field, TextField, CheckRow } from "@/components/ui/field"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useInsertMutation, useUpdateMutation, useDeleteMutation } from "@/hooks/use-offline-mutation"
import { useToast } from "@/components/toast"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import type { Goal, Asset } from "@/lib/types"

function defaultTargetDate() {
  return todayLocalISO(new Date(Date.now() + 5 * 365 * 24 * 60 * 60 * 1000))
}

export function GoalForm({
  visible,
  onClose,
  editing,
}: {
  visible: boolean
  onClose: () => void
  editing?: Goal | null
}) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { formatCompact } = useCurrency()
  const toast = useToast()
  const insert = useInsertMutation<Goal>("goals", { successMessage: "Goal added" })
  const update = useUpdateMutation<Goal>("goals", { successMessage: "Goal updated" })
  const del = useDeleteMutation("goals", { successMessage: "Goal deleted" })

  const filters = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined
  const { data: assets = [] } = useOfflineQuery<Asset>("assets", user?.id, {
    filters,
    enabled: !!activeProfile,
  })

  const [name, setName] = useState(editing?.name ?? "")
  const [target, setTarget] = useState(editing?.target_amount?.toString() ?? "")
  const [current, setCurrent] = useState(editing?.current_amount?.toString() ?? "")
  const [targetDate, setTargetDate] = useState(editing?.target_date ?? defaultTargetDate())
  const [inflation, setInflation] = useState(editing?.inflation_rate?.toString() ?? "6")
  const [linked, setLinked] = useState<string[]>(editing?.linked_assets ?? [])
  const [notes, setNotes] = useState(editing?.notes ?? "")

  const submitting = insert.isPending || update.isPending

  const toggleAsset = (id: string) =>
    setLinked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const onSubmit = async () => {
    if (!user || !activeProfile || !name) return
    const targetAmount = parseFloat(target)
    if (!Number.isFinite(targetAmount) || targetAmount <= 0) {
      toast.error("Enter a target amount greater than 0.")
      return
    }
    const data = {
      user_id: user.id,
      profile_id: activeProfile.id,
      name,
      target_amount: targetAmount,
      current_amount: parseFloat(current) || 0,
      target_date: targetDate,
      inflation_rate: Number.isFinite(parseFloat(inflation)) ? Math.max(0, parseFloat(inflation)) : 6,
      linked_assets: linked,
      notes: notes || null,
      currency: "INR",
      updated_at: new Date().toISOString(),
    }
    const res = editing ? await update.mutateAsync({ id: editing.id, data }) : await insert.mutateAsync(data)
    if (!res.error) onClose()
  }

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={editing ? "Edit Goal" : "Add Goal"}
      submitLabel={editing ? "Update" : "Add Goal"}
      submitting={submitting}
      submitDisabled={!name || !target}
      onSubmit={onSubmit}
      onDelete={editing ? async () => { const res = await del.mutateAsync(editing.id); if (!res.error) onClose() } : undefined}
    >
      <Field label="Goal Name">
        <TextField value={name} onChangeText={setName} placeholder="e.g. House Down Payment" />
      </Field>
      <Field label="Target Amount (₹)">
        <TextField value={target} onChangeText={setTarget} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      <Field label="Current Amount (₹)">
        <TextField value={current} onChangeText={setCurrent} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      <Field label="Target Date">
        <DateInput value={targetDate} onChange={setTargetDate} />
      </Field>
      <Field label="Inflation Rate (%)">
        <TextField value={inflation} onChangeText={setInflation} placeholder="6" keyboardType="decimal-pad" />
      </Field>
      {assets.length > 0 && (
        <Field label="Link Assets (optional)">
          {assets.map((a) => (
            <CheckRow
              key={a.id}
              label={a.name}
              trailing={formatCompact(Number(a.current_value) || 0)}
              checked={linked.includes(a.id)}
              onToggle={() => toggleAsset(a.id)}
            />
          ))}
        </Field>
      )}
      <Field label="Notes (optional)">
        <TextField value={notes} onChangeText={setNotes} placeholder="Any additional details..." multiline />
      </Field>
    </FormSheet>
  )
}
