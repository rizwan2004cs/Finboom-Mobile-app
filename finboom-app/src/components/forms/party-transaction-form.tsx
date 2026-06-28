// Add Party Transaction sheet. Records a lent/received/borrowed/paid_back entry
// and auto-creates a linked income/expense transaction. Mirrors the web
// AddPartyTransactionModal.

import { useState } from "react"
import { FormSheet } from "@/components/ui/form-sheet"
import { Field, TextField, ChipGrid } from "@/components/ui/field"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useToast } from "@/components/toast"
import { insertRow, updateRow } from "@/lib/offline"
import { useQueryClient } from "@tanstack/react-query"
import { PARTY_TRANSACTION_TYPES } from "@/lib/constants"
import type { Party } from "@/lib/types"

type PtType = "lent" | "received_back" | "borrowed" | "paid_back"

const TYPE_OPTIONS = PARTY_TRANSACTION_TYPES.map((t) => ({ id: t.id, label: t.label }))

export function PartyTransactionForm({
  visible,
  onClose,
  preselectedPartyId,
}: {
  visible: boolean
  onClose: () => void
  preselectedPartyId?: string
}) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { symbol } = useCurrency()
  const toast = useToast()
  const qc = useQueryClient()

  const { data: parties = [] } = useOfflineQuery<Party>("parties", user?.id, {
    order: { column: "name", ascending: true },
  })

  const [type, setType] = useState<PtType>("lent")
  const [partyId, setPartyId] = useState(preselectedPartyId ?? "")
  const [newPartyName, setNewPartyName] = useState("")
  const [amount, setAmount] = useState("")
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [dueDate, setDueDate] = useState("")
  const [notes, setNotes] = useState("")
  const [saving, setSaving] = useState(false)

  const partyOptions = parties.map((p) => ({ id: p.id, label: p.name }))

  const onSubmit = async () => {
    if (!user) return
    if (!amount || (!partyId && !newPartyName.trim())) {
      toast.error("Pick a party and enter an amount.")
      return
    }
    setSaving(true)
    try {
      // Resolve the party (create one on the fly if a name was typed).
      let resolvedPartyId = partyId
      let partyName = parties.find((p) => p.id === partyId)?.name ?? "Party"
      if (!resolvedPartyId && newPartyName.trim()) {
        const { data } = await insertRow<Party>("parties", {
          user_id: user.id,
          name: newPartyName.trim(),
        })
        if (data) {
          resolvedPartyId = data.id
          partyName = data.name
        }
      }
      if (!resolvedPartyId) {
        toast.error("Couldn't resolve party.")
        return
      }

      const amt = parseFloat(amount) || 0
      const { data: pt, error } = await insertRow<{ id: string }>("party_transactions", {
        user_id: user.id,
        party_id: resolvedPartyId,
        type,
        amount: amt,
        currency: "INR",
        date,
        due_date: dueDate || null,
        notes: notes.trim() || null,
      })
      if (error || !pt) {
        toast.error("Couldn't save entry.")
        return
      }

      // Auto-create the matching income/expense transaction.
      if (activeProfile) {
        const map: Record<PtType, { type: "income" | "expense"; label: string }> = {
          received_back: { type: "income", label: `Received back from ${partyName}` },
          borrowed: { type: "income", label: `Borrowed from ${partyName}` },
          lent: { type: "expense", label: `Lent to ${partyName}` },
          paid_back: { type: "expense", label: `Paid back to ${partyName}` },
        }
        const m = map[type]
        const { data: tx } = await insertRow<{ id: string }>("transactions", {
          user_id: user.id,
          profile_id: activeProfile.id,
          type: m.type,
          category: "other",
          amount: amt,
          description: m.label,
          date,
          currency: "INR",
        })
        if (tx) await updateRow("party_transactions", pt.id, { linked_transaction_id: tx.id })
      }

      qc.invalidateQueries({ queryKey: ["party_transactions"] })
      qc.invalidateQueries({ queryKey: ["parties"] })
      qc.invalidateQueries({ queryKey: ["transactions"] })
      toast.success("Entry added")
      onClose()
    } finally {
      setSaving(false)
    }
  }

  const showDue = type === "lent" || type === "borrowed"

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title="Party Transaction"
      submitLabel="Add Entry"
      submitting={saving}
      submitDisabled={!amount}
      onSubmit={onSubmit}
    >
      <Field label="Type">
        <ChipGrid options={TYPE_OPTIONS} value={type} onChange={setType} />
      </Field>
      {parties.length > 0 && (
        <Field label="Party">
          <ChipGrid options={partyOptions} value={partyId} onChange={setPartyId} />
        </Field>
      )}
      <Field label={parties.length > 0 ? "Or add a new party" : "Party name"}>
        <TextField value={newPartyName} onChangeText={setNewPartyName} placeholder="e.g. Rahul" />
      </Field>
      <Field label={`Amount (${symbol})`}>
        <TextField value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" big />
      </Field>
      <Field label="Date" hint="Format: YYYY-MM-DD">
        <TextField value={date} onChangeText={setDate} placeholder="2026-06-24" />
      </Field>
      {showDue && (
        <Field label="Reminder / Due Date (optional)" hint="Format: YYYY-MM-DD">
          <TextField value={dueDate} onChangeText={setDueDate} placeholder="2026-07-24" />
        </Field>
      )}
      <Field label="Notes (optional)">
        <TextField value={notes} onChangeText={setNotes} placeholder="e.g. For trip expenses" />
      </Field>
    </FormSheet>
  )
}
