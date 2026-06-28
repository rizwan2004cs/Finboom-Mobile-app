// Add/Edit Transaction sheet. Supports an expense "spent for" a party, which
// creates a linked party_transaction (lent). Mirrors the web AddTransactionModal.

import { useState } from "react"
import { FormSheet } from "@/components/ui/form-sheet"
import { Field, TextField, Segmented, ChipGrid } from "@/components/ui/field"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useInsertMutation, useUpdateMutation, useDeleteMutation } from "@/hooks/use-offline-mutation"
import { insertRow } from "@/lib/offline"
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/constants"
import type { Transaction, Party } from "@/lib/types"

type TxType = "income" | "expense"

export function TransactionForm({
  visible,
  onClose,
  editing,
}: {
  visible: boolean
  onClose: () => void
  editing?: Transaction | null
}) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { symbol } = useCurrency()
  const insert = useInsertMutation<Transaction>("transactions", { successMessage: "Transaction added" })
  const update = useUpdateMutation<Transaction>("transactions", { successMessage: "Transaction updated" })
  const del = useDeleteMutation("transactions", { successMessage: "Transaction deleted" })

  const { data: parties = [] } = useOfflineQuery<Party>("parties", user?.id, {
    order: { column: "name", ascending: true },
  })

  const [type, setType] = useState<TxType>((editing?.type as TxType) ?? "expense")
  const [amount, setAmount] = useState(editing?.amount?.toString() ?? "")
  const [category, setCategory] = useState(editing?.category ?? "")
  const [description, setDescription] = useState(editing?.description ?? "")
  const [date, setDate] = useState(editing?.date ?? new Date().toISOString().slice(0, 10))
  const [partyId, setPartyId] = useState("")
  const [dueDate, setDueDate] = useState("")

  const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  const categoryOptions = categories.map((c) => ({ id: c.id, label: c.label }))
  const partyOptions = [{ id: "", label: "For myself" }, ...parties.map((p) => ({ id: p.id, label: p.name }))]

  const submitting = insert.isPending || update.isPending

  const onSubmit = async () => {
    if (!user || !activeProfile || !amount) return
    const amt = parseFloat(amount) || 0
    const cat = category || categories[0].id

    if (editing) {
      await update.mutateAsync({
        id: editing.id,
        data: { type, category: cat, amount: amt, description: description || null, date },
      })
    } else {
      const res = await insert.mutateAsync({
        user_id: user.id,
        profile_id: activeProfile.id,
        type,
        category: cat,
        amount: amt,
        description: description || null,
        date,
        currency: "INR",
      })
      if (type === "expense" && partyId && res?.data) {
        await insertRow("party_transactions", {
          user_id: user.id,
          party_id: partyId,
          type: "lent",
          amount: amt,
          currency: "INR",
          date,
          due_date: dueDate || null,
          notes: description || null,
          linked_transaction_id: res.data.id,
        })
      }
    }
    onClose()
  }

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={editing ? "Edit Transaction" : "Add Transaction"}
      submitLabel={editing ? "Update" : "Add Transaction"}
      submitting={submitting}
      submitDisabled={!amount}
      onSubmit={onSubmit}
      onDelete={editing ? async () => { await del.mutateAsync(editing.id); onClose() } : undefined}
    >
      <Segmented<TxType>
        options={[
          { value: "expense", label: "Expense" },
          { value: "income", label: "Income" },
        ]}
        value={type}
        onChange={(v) => {
          setType(v)
          setCategory("")
        }}
      />
      <Field label={`Amount (${symbol})`}>
        <TextField value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" big />
      </Field>
      <Field label="Category">
        <ChipGrid options={categoryOptions} value={category || categories[0].id} onChange={setCategory} />
      </Field>
      <Field label="Description (optional)">
        <TextField value={description} onChangeText={setDescription} placeholder="e.g. Swiggy order" />
      </Field>
      <Field label="Date" hint="Format: YYYY-MM-DD">
        <TextField value={date} onChangeText={setDate} placeholder="2026-06-24" />
      </Field>
      {!editing && type === "expense" && parties.length > 0 && (
        <Field label="Spent for (optional)" hint="If spent for someone, it's tracked as a receivable.">
          <ChipGrid options={partyOptions} value={partyId} onChange={setPartyId} />
        </Field>
      )}
      {!editing && type === "expense" && partyId !== "" && (
        <Field label="Due Date (optional)" hint="Format: YYYY-MM-DD">
          <TextField value={dueDate} onChangeText={setDueDate} placeholder="2026-07-24" />
        </Field>
      )}
    </FormSheet>
  )
}
