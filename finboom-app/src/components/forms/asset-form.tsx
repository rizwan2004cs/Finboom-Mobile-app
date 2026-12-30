// Add/Edit Asset sheet. Values are entered in the chosen currency and normalised
// to INR on save (the rest of the app aggregates in INR). Mirrors the web
// AddAssetModal.

import { useState } from "react"
import { FormSheet } from "@/components/ui/form-sheet"
import { Field, TextField, Dropdown } from "@/components/ui/field"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { useInsertMutation, useUpdateMutation, useDeleteMutation } from "@/hooks/use-offline-mutation"
import { ASSET_CLASSES, CURRENCIES } from "@/lib/constants"
import type { Asset } from "@/lib/types"

const CLASS_OPTIONS = ASSET_CLASSES.map((c) => ({ id: c.id, label: c.label }))
const CURRENCY_OPTIONS = CURRENCIES.map((c) => ({ id: c.code, label: `${c.symbol} ${c.code}` }))

export function AssetForm({
  visible,
  onClose,
  editing,
}: {
  visible: boolean
  onClose: () => void
  editing?: Asset | null
}) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { toINR } = useCurrency()
  const insert = useInsertMutation<Asset>("assets", { successMessage: "Asset added" })
  const update = useUpdateMutation<Asset>("assets", { successMessage: "Asset updated" })
  const del = useDeleteMutation("assets", { successMessage: "Asset deleted" })

  const [name, setName] = useState(editing?.name ?? "")
  const [assetClass, setAssetClass] = useState(editing?.asset_class ?? "stocks")
  const [currentValue, setCurrentValue] = useState(editing?.current_value?.toString() ?? "")
  const [investedValue, setInvestedValue] = useState(editing?.invested_value?.toString() ?? "")
  const [currency, setCurrency] = useState(editing?.currency ?? "INR")
  const [units, setUnits] = useState(editing?.units?.toString() ?? "")
  const [notes, setNotes] = useState(editing?.notes ?? "")

  const submitting = insert.isPending || update.isPending

  const onSubmit = async () => {
    if (!user || !activeProfile || !name) return
    const data = {
      user_id: user.id,
      profile_id: activeProfile.id,
      name,
      asset_class: assetClass,
      current_value: toINR(parseFloat(currentValue) || 0, currency),
      invested_value: toINR(parseFloat(investedValue) || 0, currency),
      currency: "INR",
      units: units ? parseFloat(units) : null,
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
      title={editing ? "Edit Asset" : "Add Asset"}
      submitLabel={editing ? "Update" : "Add Asset"}
      submitting={submitting}
      submitDisabled={!name || !currentValue}
      onSubmit={onSubmit}
      onDelete={editing ? async () => { const res = await del.mutateAsync(editing.id); if (!res.error) onClose() } : undefined}
    >
      <Field label="Name">
        <TextField value={name} onChangeText={setName} placeholder="e.g. Reliance Industries" />
      </Field>
      <Field label="Asset Class">
        <Dropdown options={CLASS_OPTIONS} value={assetClass} onChange={setAssetClass} />
      </Field>
      <Field label="Current Value">
        <TextField value={currentValue} onChangeText={setCurrentValue} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      <Field label="Invested Value">
        <TextField value={investedValue} onChangeText={setInvestedValue} placeholder="0" keyboardType="decimal-pad" />
      </Field>
      <Field label="Currency">
        <Dropdown options={CURRENCY_OPTIONS} value={currency} onChange={setCurrency} />
      </Field>
      <Field label="Units (optional)">
        <TextField value={units} onChangeText={setUnits} placeholder="e.g. 100" keyboardType="decimal-pad" />
      </Field>
      <Field label="Notes (optional)">
        <TextField value={notes} onChangeText={setNotes} placeholder="Any additional details..." multiline />
      </Field>
    </FormSheet>
  )
}
