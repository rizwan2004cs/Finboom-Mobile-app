// Add or edit a person or business you lend to and borrow from.

import { useState } from "react"
import { FormSheet } from "@/components/ui/form-sheet"
import { Field, TextField } from "@/components/ui/field"
import { useUser } from "@/hooks/use-auth"
import { useInsertMutation, useUpdateMutation } from "@/hooks/use-offline-mutation"
import type { Party } from "@/lib/types"

export function PartyForm({ onClose, editing }: { onClose: () => void; editing?: Party | null }) {
  const { user } = useUser()
  const insert = useInsertMutation("parties", { successMessage: "Party added" })
  const update = useUpdateMutation("parties", { successMessage: "Party updated" })
  const [name, setName] = useState(editing?.name ?? "")
  const [phone, setPhone] = useState(editing?.phone ?? "")
  const [notes, setNotes] = useState(editing?.notes ?? "")
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async () => {
    if (!user || !name.trim()) return
    const digits = phone.replace(/\D+/g, "")
    if (phone.trim() && (digits.length < 6 || digits.length > 15)) return setError("Enter a phone number with 6 to 15 digits.")
    const data = { name: name.trim(), phone: digits || null, notes: notes.trim() || null }
    const res = editing ? await update.mutateAsync({ id: editing.id, data }) : await insert.mutateAsync({ user_id: user.id, ...data })
    if (!res.error) onClose()
  }

  return (
    <FormSheet
      visible
      onClose={onClose}
      title={editing ? "Edit Party" : "Add Party"}
      submitting={insert.isPending || update.isPending}
      submitDisabled={!name.trim()}
      onSubmit={onSubmit}
      error={error}
    >
      <Field label="Name"><TextField value={name} onChangeText={setName} placeholder="e.g. Rahul" /></Field>
      <Field label="Phone (optional)"><TextField value={phone} onChangeText={setPhone} placeholder="98765 43210" keyboardType="number-pad" /></Field>
      <Field label="Notes (optional)"><TextField value={notes} onChangeText={setNotes} placeholder="e.g. College friend" /></Field>
    </FormSheet>
  )
}
