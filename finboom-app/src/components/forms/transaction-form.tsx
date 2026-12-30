// Add/Edit Transaction sheet. Supports an expense "spent for" a party, which
// creates a linked party_transaction (lent). Mirrors the web AddTransactionModal.

import { preferredAccount } from "@/lib/default-account"
import { transactionDateError } from "@/lib/finance/transaction-guard"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { useEffect, useRef, useState } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { FormSheet } from "@/components/ui/form-sheet"
import { DateInput, Field, TextField, Segmented, Dropdown } from "@/components/ui/field"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { useToast } from "@/components/toast"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useInsertMutation, useUpdateMutation } from "@/hooks/use-offline-mutation"
import { useQueryClient } from "@tanstack/react-query"
import { deleteRow, fetchTable, insertRow, updateRow } from "@/lib/offline"
import { deleteTransactionWithLinks } from "@/lib/finance/delete-transaction"
import { CREDIT_CARD_BILL_CATEGORY, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/constants"
import { isCreditCard } from "@/lib/finance/accounts"
import {
  accountTagError,
  lastAccountKey,
} from "@/lib/accounts/transaction-account"
import { TRANSFER_CATEGORY, ADJUSTMENT_CATEGORY } from "@/lib/constants"
import { NewPartyFields } from "@/components/ui/new-party-fields"
import { useAccounts } from "@/hooks/use-accounts"
import { amountToField, fieldToInr } from "@/lib/money-input"
import type { PartyTransaction, Transaction, Party } from "@/lib/types"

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
  const { symbol, currency, convert, toINR } = useCurrency()
  const insert = useInsertMutation<Transaction>("transactions", { successMessage: "Transaction added" })
  const update = useUpdateMutation<Transaction>("transactions", { successMessage: "Transaction updated" })
  const qc = useQueryClient()
  const toast = useToast()
  // Track, Parties and Home all show party entries, so they must reload with the transaction.
  const refreshLinked = () => {
    for (const key of ["transactions", "party_transactions", "sip_payments"]) qc.invalidateQueries({ queryKey: [key] })
  }

  const { data: parties = [] } = useOfflineQuery<Party>("parties", user?.id, {
    order: { column: "name", ascending: true },
  })

  const { accounts, isFetched: accountsFetched } = useAccounts()

  const [type, setType] = useState<TxType>((editing?.type as TxType) ?? "expense")
  // Stored amounts are INR; the field shows the display currency.
  const [initialAmount] = useState(() => amountToField(editing?.amount, convert))
  const [amount, setAmount] = useState(initialAmount)
  const [saving, setSaving] = useState(false)
  const [category, setCategory] = useState(editing?.category ?? "")
  const [description, setDescription] = useState(editing?.description ?? "")
  const [date, setDate] = useState(editing?.date ?? todayLocalISO())
  const [partyId, setPartyId] = useState("")
  const [dueDate, setDueDate] = useState("")
  const [accountId, setAccountId] = useState(editing?.account_id ?? "")
  const [error, setError] = useState<string | null>(null)
  const accountTouched = useRef(false)

  // Transfers and balance adjustments move money between your own accounts: their account tag is
  // part of the pair, so this form must not change it.
  const isMovement = editing?.category === TRANSFER_CATEGORY || editing?.category === ADJUSTMENT_CATEGORY

  // New transaction: default to the account used last on this profile, once accounts are known.
  useEffect(() => {
    if (editing || !activeProfile || !accountsFetched || accountTouched.current) return
    let cancelled = false
    preferredAccount(activeProfile.id, accounts, type)
      .then((preferred) => {
        if (!cancelled && !accountTouched.current) {
          setAccountId(preferred)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // Re-resolve when the direction changes: money coming in never defaults to a card.
  }, [editing, activeProfile, accountsFetched, accounts, type])

  const accountOptions = [
    { id: "", label: "Not tracked" },
    ...accounts.map((a) => ({
      id: a.id,
      label: isCreditCard(a) ? `${a.name} (card)` : a.name,
    })),
  ]
  // Until the list is in, keep the tag as it is: dropping it here would silently untag the entry.
  const validAccountId = !accountsFetched || accounts.some((a) => a.id === accountId) ? accountId : ""

  // Card bill payments are recorded from Cash & Bank, never as a plain expense.
  const pickableExpense = EXPENSE_CATEGORIES.filter((c) => c.id !== CREDIT_CARD_BILL_CATEGORY)
  const categories = type === "income" ? INCOME_CATEGORIES : pickableExpense
  const categoryOptions = categories.map((c) => ({ id: c.id, label: c.label }))
  const partyOptions = [{ id: "", label: "For myself" }, ...parties.map((p) => ({ id: p.id, label: p.name }))]


  const onSubmit = async () => {
    if (saving) return
    setSaving(true)
    try {
      await save()
    } finally {
      setSaving(false)
    }
  }

  const save = async () => {
    if (!user || !activeProfile) return
    if (editing?.transfer_group_id) return setError("This entry is one side of a transfer: manage it from Cash & Bank.")
    const amt = fieldToInr(amount, (n) => toINR(n, currency), editing ? { text: initialAmount, inr: Number(editing.amount) } : undefined)
    if (!(amt > 0)) return setError("Enter an amount greater than 0.")
    const cat = category || categories[0].id

    if (!isMovement) {
      const tagged = validAccountId ? accounts.find((a) => a.id === validAccountId) : undefined
      // Read fresh: the balance check must not run on a list that is still loading.
      const others = tagged ? (await fetchTable<Transaction>("transactions", user.id)).filter((t) => t.id !== editing?.id) : []
      const problem = transactionDateError(date, tagged) ?? accountTagError(tagged, { type, amount: amt, date }, others)
      if (problem) {
        setError(problem)
        return
      }
    }
    if (!editing && type === "expense" && partyId && dueDate && dueDate < date) return setError("Due date cannot be before the transaction date.")
    setError(null)

    if (editing) {
      const res = await update.mutateAsync({
        id: editing.id,
        data: {
          type,
          category: cat,
          amount: amt,
          description: description || null,
          date,
          ...(isMovement ? {} : { account_id: validAccountId || null }),
        },
      })
      if (res.error) return
      // Keep the linked party entry on the same amount and date, or remove it if the direction flipped.
      if (!isMovement) {
        const linked = (await fetchTable<PartyTransaction>("party_transactions", user.id)).filter((p) => p.linked_transaction_id === editing.id)
        for (const p of linked) {
          const expected = p.type === "borrowed" || p.type === "received_back" ? "income" : "expense"
          if (type !== expected) await deleteRow("party_transactions", p.id)
          else await updateRow("party_transactions", p.id, { amount: amt, date })
        }
        if (linked.length) refreshLinked()
      }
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
        account_id: validAccountId || null,
      })
      if (res.error) return
      if (type === "expense" && partyId && res?.data) {
        const link = await insertRow("party_transactions", {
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
        if (link.error) toast.error("The expense was saved, but not the party entry. Add it from Parties.")
        refreshLinked()
      }
    }
    // Remember the account for the next entry on this profile ("" forgets it).
    if (!editing && accountsFetched) {
      const key = lastAccountKey(activeProfile.id)
      ;(validAccountId ? AsyncStorage.setItem(key, validAccountId) : AsyncStorage.removeItem(key)).catch(() => {})
    }
    onClose()
  }

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title={editing ? "Edit Transaction" : "Add Transaction"}
      submitLabel={editing ? "Update" : "Add Transaction"}
      submitting={saving}
      submitDisabled={!amount}
      error={error}
      onSubmit={onSubmit}
      confirmDelete={editing ? "Delete this transaction?" : undefined}
      onDelete={editing ? async () => {
        const { error: failed } = await deleteTransactionWithLinks(user!.id, editing)
        refreshLinked()
        if (failed) return
        toast.success("Transaction deleted")
        onClose()
      } : undefined}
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
          setError(null)
        }}
      />
      <Field label={`Amount (${symbol})`}>
        <TextField value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" big />
      </Field>
      <Field label="Category">
        <Dropdown options={categoryOptions} value={category || categories[0].id} onChange={setCategory} />
      </Field>
      {!isMovement && accounts.length > 0 && (
        <Field
          label={type === "income" ? "Received in" : "Paid from"}
          hint="Optional. Tag an account so Cash & Bank balances track reality."
        >
          <Dropdown
            options={accountOptions}
            value={validAccountId}
            onChange={(id) => {
              accountTouched.current = true
              setAccountId(id)
              setError(null)
            }}
          />
        </Field>
      )}
      <Field label="Description (optional)">
        <TextField value={description} onChangeText={setDescription} placeholder="e.g. Swiggy order" />
      </Field>
      <Field label="Date">
        <DateInput value={date} onChange={setDate} />
      </Field>
      {!editing && type === "expense" && (
        <Field label="Spent for (optional)" hint="If spent for someone, it's tracked as a receivable.">
          <Dropdown options={partyOptions} value={partyId} onChange={setPartyId} />
          {user && <NewPartyFields userId={user.id} onAdded={(p) => setPartyId(p.id)} />}
        </Field>
      )}
      {!editing && type === "expense" && partyId !== "" && (
        <Field label="Due Date (optional)">
          <DateInput value={dueDate} onChange={setDueDate} optional />
        </Field>
      )}
    </FormSheet>
  )
}
