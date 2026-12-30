// Add/Edit Transaction sheet. Supports an expense "spent for" a party, which
// creates a linked party_transaction (lent). Mirrors the web AddTransactionModal.

import { preferredAccount } from "@/lib/default-account"
import { transactionDateError } from "@/lib/finance/transaction-guard"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { useEffect, useRef, useState } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { FormSheet } from "@/components/ui/form-sheet"
import { Field, TextField, Segmented, ChipGrid } from "@/components/ui/field"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useInsertMutation, useUpdateMutation, useDeleteMutation } from "@/hooks/use-offline-mutation"
import { insertRow } from "@/lib/offline"
import { CREDIT_CARD_BILL_CATEGORY, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "@/lib/constants"
import { isCreditCard } from "@/lib/finance/accounts"
import {
  accountTagError,
  lastAccountKey,
  selectableAccounts,
} from "@/lib/accounts/transaction-account"
import { TRANSFER_CATEGORY, ADJUSTMENT_CATEGORY } from "@/lib/constants"
import type { Account, Transaction, Party } from "@/lib/types"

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

  const profileFilter = activeProfile
    ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }]
    : undefined
  const { data: accounts = [], isFetched: accountsFetched } = useOfflineQuery<Account>("accounts", user?.id, {
    filters: profileFilter,
    enabled: !!activeProfile,
    order: { column: "created_at", ascending: true },
  })
  const { data: allTransactions = [] } = useOfflineQuery<Transaction>("transactions", user?.id, {
    filters: profileFilter,
    enabled: !!activeProfile,
  })

  const [type, setType] = useState<TxType>((editing?.type as TxType) ?? "expense")
  const [amount, setAmount] = useState(editing?.amount?.toString() ?? "")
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
    // Re-resolve when the direction changes (a card can't receive income).
  }, [editing, activeProfile, accountsFetched, accounts, type])

  const accountOptions = [
    { id: "", label: "Not tracked" },
    ...selectableAccounts(accounts, type).map((a) => ({
      id: a.id,
      label: isCreditCard(a) ? `${a.name} (card)` : a.name,
    })),
  ]
  const validAccountId = accounts.some((a) => a.id === accountId) ? accountId : ""

  // Card bill payments are recorded from Cash & Bank, never as a plain expense.
  const pickableExpense = EXPENSE_CATEGORIES.filter((c) => c.id !== CREDIT_CARD_BILL_CATEGORY)
  const categories = type === "income" ? INCOME_CATEGORIES : pickableExpense
  const categoryOptions = categories.map((c) => ({ id: c.id, label: c.label }))
  const partyOptions = [{ id: "", label: "For myself" }, ...parties.map((p) => ({ id: p.id, label: p.name }))]

  const submitting = insert.isPending || update.isPending

  const onSubmit = async () => {
    if (!user || !activeProfile || !amount) return
    const amt = parseFloat(amount) || 0
    const cat = category || categories[0].id

    if (!isMovement) {
      const tagged = validAccountId ? accounts.find((a) => a.id === validAccountId) : undefined
      const others = allTransactions.filter((t) => t.id !== editing?.id)
      const problem = transactionDateError(date, tagged) ?? accountTagError(tagged, { type, amount: amt, date }, others)
      if (problem) {
        setError(problem)
        return
      }
    }
    setError(null)

    if (editing) {
      await update.mutateAsync({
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
    // Remember the account for the next entry on this profile ("" forgets it).
    if (!isMovement) {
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
      submitting={submitting}
      submitDisabled={!amount}
      error={error}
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
          setError(null)
          // A credit card can't receive income.
          const current = accounts.find((a) => a.id === accountId)
          if (v === "income" && current && isCreditCard(current)) setAccountId("")
        }}
      />
      <Field label={`Amount (${symbol})`}>
        <TextField value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" big />
      </Field>
      <Field label="Category">
        <ChipGrid options={categoryOptions} value={category || categories[0].id} onChange={setCategory} />
      </Field>
      {!isMovement && accounts.length > 0 && (
        <Field
          label={type === "income" ? "Received in" : "Paid from"}
          hint="Optional. Tag an account so Cash & Bank balances track reality."
        >
          <ChipGrid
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
