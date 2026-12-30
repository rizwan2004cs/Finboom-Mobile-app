// Add Party Transaction sheet. Records a lent/received/borrowed/paid_back entry
// and auto-creates a linked income/expense transaction. Mirrors the web
// AddPartyTransactionModal.

import { useEffect, useState } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { FormSheet } from "@/components/ui/form-sheet"
import { Field, TextField, ChipGrid } from "@/components/ui/field"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useToast } from "@/components/toast"
import { fetchTable, insertRow, updateRow } from "@/lib/offline"
import { lastAccountKey, resolveRememberedAccount, selectableAccounts } from "@/lib/accounts/transaction-account"
import { preferredAccount } from "@/lib/default-account"
import { isValidISODate, todayLocalISO } from "@/lib/accounts/account-actions"
import { isCreditCard } from "@/lib/finance/accounts"
import { entryOutstanding, isEntryOpen, outstandingByEntry } from "@/lib/finance/parties"
import { spendGuardFor, transactionDateError } from "@/lib/finance/transaction-guard"
import { useQueryClient } from "@tanstack/react-query"
import { PARTY_TRANSACTION_TYPES } from "@/lib/constants"
import type { Account, Party, PartyTransaction, Transaction } from "@/lib/types"

export type PtType = "lent" | "received_back" | "borrowed" | "paid_back"

const TYPE_OPTIONS = PARTY_TRANSACTION_TYPES.map((t) => ({ id: t.id, label: t.label }))

export function PartyTransactionForm({
  visible,
  onClose,
  preselectedPartyId,
  preselectedType,
  settlesId: initialSettles,
  prefillAmount,
}: {
  visible: boolean
  onClose: () => void
  preselectedPartyId?: string
  preselectedType?: PtType
  /** The lent/borrowed entry a repayment settles. */
  settlesId?: string
  prefillAmount?: number
}) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { symbol } = useCurrency()
  const toast = useToast()
  const qc = useQueryClient()

  const { data: parties = [] } = useOfflineQuery<Party>("parties", user?.id, {
    order: { column: "name", ascending: true },
  })

  const [type, setType] = useState<PtType>(preselectedType ?? "lent")
  const [partyId, setPartyId] = useState(preselectedPartyId ?? "")
  const [newPartyName, setNewPartyName] = useState("")
  const [amount, setAmount] = useState(prefillAmount ? String(prefillAmount) : "")
  const [date, setDate] = useState(todayLocalISO())
  const [dueDate, setDueDate] = useState("")
  const [notes, setNotes] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [settles, setSettles] = useState(initialSettles ?? "")
  const [pickedAccount, setPickedAccount] = useState<string | null>(null)
  const [preferred, setPreferred] = useState("")

  const { data: entries = [] } = useOfflineQuery<PartyTransaction>("party_transactions", user?.id, {})
  const { data: accounts = [] } = useOfflineQuery<Account>("accounts", user?.id, {
    filters: activeProfile ? [{ column: "profile_id", op: "eq", value: activeProfile.id }] : undefined,
    enabled: !!activeProfile,
    order: { column: "created_at", ascending: true },
  })
  const profileId = activeProfile?.id

  // Lending and paying back take money out; borrowing and being repaid bring it in.
  const moneyOut = type === "lent" || type === "paid_back"
  const isRepayment = type === "received_back" || type === "paid_back"
  const direction = moneyOut ? "expense" : "income"
  useEffect(() => {
    if (!profileId) return
    let stale = false
    preferredAccount(profileId, accounts, direction).then((id) => { if (!stale) setPreferred(id) })
    return () => { stale = true }
  }, [profileId, accounts, direction])
  // Until one is picked, start with the default account. Money in never goes to a card.
  const accountId = resolveRememberedAccount(pickedAccount ?? preferred, accounts, direction)

  // Open entries this repayment could settle: same person, matching direction.
  const outstanding = outstandingByEntry(entries)
  const settleable = isRepayment
    ? entries.filter((e) => e.party_id === partyId && e.type === (type === "received_back" ? "lent" : "borrowed") && isEntryOpen(e, outstanding))
    : []
  const settlesId = settleable.some((e) => e.id === settles) ? settles : ""

  const partyOptions = parties.map((p) => ({ id: p.id, label: p.name }))

  const onSubmit = async () => {
    if (!user) return
    const amt = parseFloat(amount)
    if (!partyId && !newPartyName.trim()) return setError("Pick a party or add a new one.")
    if (!(amt > 0)) return setError("Enter an amount greater than 0.")
    const account = accounts.find((x) => x.id === accountId)
    const dateError = transactionDateError(date, account)
    if (dateError) return setError(dateError)
    const due = isRepayment ? "" : dueDate.trim()
    if (due && (!isValidISODate(due) || due < date)) return setError("Due date cannot be before the transaction date.")
    if (account && moneyOut) {
      const problem = spendGuardFor(account, await fetchTable<Transaction>("transactions", user.id), amt)
      if (problem) return setError(problem)
    }
    setError(null)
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

      const { data: pt, error } = await insertRow<{ id: string }>("party_transactions", {
        user_id: user.id,
        party_id: resolvedPartyId,
        type,
        amount: amt,
        currency: "INR",
        date,
        due_date: due || null,
        notes: notes.trim() || null,
        settles_transaction_id: settlesId || null,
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
          account_id: accountId || null,
        })
        if (tx) await updateRow("party_transactions", pt.id, { linked_transaction_id: tx.id })
        const key = lastAccountKey(activeProfile.id)
        ;(accountId ? AsyncStorage.setItem(key, accountId) : AsyncStorage.removeItem(key)).catch(() => {})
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

  return (
    <FormSheet
      visible={visible}
      onClose={onClose}
      title="Party Transaction"
      submitLabel="Add Entry"
      submitting={saving}
      submitDisabled={!amount}
      onSubmit={onSubmit}
      error={error}
    >
      <Field label="Type">
        <ChipGrid options={TYPE_OPTIONS} value={type} onChange={setType} />
      </Field>
      {parties.length > 0 && (
        <Field label="Party">
          <ChipGrid options={partyOptions} value={partyId} onChange={(id) => { setPartyId(id); setNewPartyName("") }} />
        </Field>
      )}
      {settleable.length > 0 && (
        <Field label="Settles which entry?">
          <ChipGrid
            options={[
              { id: "", label: "Automatic" },
              ...settleable.map((e) => ({ id: e.id, label: `${e.date} · ${symbol}${entryOutstanding(e, outstanding).toLocaleString("en-IN")} left` })),
            ]}
            value={settlesId}
            onChange={setSettles}
          />
        </Field>
      )}
      {accounts.length > 0 && (
        <Field label={moneyOut ? "Paid from" : "Received in"}>
          <ChipGrid
            options={[
              { id: "", label: "Not tracked" },
              ...selectableAccounts(accounts, moneyOut ? "expense" : "income").map((x) => ({ id: x.id, label: isCreditCard(x) ? `${x.name} (card)` : x.name })),
            ]}
            value={accountId}
            onChange={setPickedAccount}
          />
        </Field>
      )}
      <Field label={parties.length > 0 ? "Or add a new party" : "Party name"}>
        <TextField value={newPartyName} onChangeText={(v) => { setNewPartyName(v); if (v.trim()) setPartyId("") }} placeholder="e.g. Rahul" />
      </Field>
      <Field label={`Amount (${symbol})`}>
        <TextField value={amount} onChangeText={setAmount} placeholder="0" keyboardType="decimal-pad" big />
      </Field>
      <Field label="Date" hint="Format: YYYY-MM-DD">
        <TextField value={date} onChangeText={setDate} placeholder="2026-06-24" />
      </Field>
      {!isRepayment && (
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
