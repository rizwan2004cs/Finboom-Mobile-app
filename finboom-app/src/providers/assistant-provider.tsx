// The "Ask FinBoom" assistant. State lives here (not in the sheet) so the conversation survives closing
// and reopening the sheet. Flow, like the website: send the conversation plus a data snapshot, run any
// read-only lookup the model asks for, open a page on request, and for anything that changes data show
// a confirmation card first.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { router } from "expo-router"
import AsyncStorage from "@react-native-async-storage/async-storage"
import * as Crypto from "expo-crypto"
import { useAuth as useClerkAuth } from "@clerk/clerk-expo"
import { useQueryClient } from "@tanstack/react-query"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { fetchTable } from "@/lib/offline"
import { preferredAccount } from "@/lib/default-account"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { createFailureBreaker } from "@/lib/assistant/breaker"
import { askAssistant } from "@/lib/assistant/client"
import { buildAssistantContext, runAssistantQuery, type AssistantData } from "@/lib/assistant/context"
import { executeAssistantAction, undoAssistantAction, type PendingAction } from "@/lib/assistant/execute"
import { loadSessions, saveSession, type ChatSession } from "@/lib/assistant/sessions"
import { appRouteFor } from "@/lib/assistant/app-routes"
import type {
  Account, Asset, Budget, Party, PartyTransaction, Sip, SipPayment, Transaction,
} from "@/lib/types"
import { AssistantSheet } from "@/components/assistant/assistant-sheet"
import { AssistantContext, type AssistantValue, type ChatMessage } from "@/providers/assistant-context"

const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? ""

const uuid = () => Crypto.randomUUID()

export function AssistantProvider({ children }: { children: ReactNode }) {
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const { getToken } = useClerkAuth()
  const qc = useQueryClient()
  const [isOpen, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [pending, setPending] = useState<PendingAction | null>(null)
  const [busy, setBusy] = useState(false)
  const [sessions, setSessions] = useState<ChatSession[]>([])
  const [sessionId, setSessionId] = useState(uuid)
  const uid = user?.id
  const profileId = activeProfile?.id

  // Each profile has its own chats: switching starts a fresh one and loads that profile's list.
  useEffect(() => {
    let stale = false
    setMessages([])
    setPending(null)
    setSessionId(uuid())
    setSessions([])
    if (uid && profileId) loadSessions(uid, profileId).then((list) => { if (!stale) setSessions(list) })
    return () => { stale = true }
  }, [uid, profileId])
  // Runs only when the messages change, so a profile switch can never file this chat under the other profile.
  useEffect(() => {
    if (uid && profileId && messages.length) saveSession(uid, profileId, sessionId, messages).then(setSessions)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages])
  const breaker = useRef(createFailureBreaker())

  const loadData = useCallback(async (): Promise<{ data: AssistantData; defaultAccountId: string }> => {
    const uid = user!.id
    const pid = activeProfile!.id
    const [accounts, parties, assets, budgets, transactions, partyTransactions, sips, sipPayments] = await Promise.all([
      fetchTable<Account>("accounts", uid),
      fetchTable<Party>("parties", uid),
      fetchTable<Asset>("assets", uid),
      fetchTable<Budget>("budgets", uid),
      fetchTable<Transaction>("transactions", uid),
      fetchTable<PartyTransaction>("party_transactions", uid),
      fetchTable<Sip>("sips", uid),
      fetchTable<SipPayment>("sip_payments", uid),
    ])
    const defaultAccountId = await preferredAccount(pid, accounts.filter((a) => a.profile_id === pid), "expense")
    return { data: { accounts, parties, assets, budgets, transactions, partyTransactions, sips, sipPayments }, defaultAccountId }
  }, [user, activeProfile])

  // One model round trip. Read-only lookups run automatically and are fed back (max 2 rounds), so a
  // question like "what did I spend on food in June" needs no confirmation.
  const converse = useCallback(
    async (history: ChatMessage[], depth: number): Promise<void> => {
      const { data, defaultAccountId } = await loadData()
      const today = todayLocalISO()
      const pid = activeProfile!.id
      const context = buildAssistantContext(data, { profileId: pid, today, defaultAccountId })
      const token = await getToken()
      if (!token) throw new Error("You're signed out. Sign in again to use the assistant.")
      const res = await askAssistant(API_BASE, token, history.map(({ role, content }) => ({ role, content })), context)

      if (res.action?.kind === "query" && depth < 2) {
        const result = runAssistantQuery(data, res.action, { profileId: pid, today })
        const dataMsg: ChatMessage = { id: uuid(), role: "user", content: `[DATA] ${JSON.stringify(result)}`, hidden: true }
        setMessages((prev) => [...prev, dataMsg])
        await converse([...history, dataMsg], depth + 1)
        return
      }

      let reply = res.reply
      let navigateTo: string | null = null
      if (res.action?.kind === "navigate") {
        navigateTo = appRouteFor(res.action.path)
        if (!navigateTo) reply = `${reply}\n\nThat page isn't in the app yet. You can open it on the website.`
      }
      setMessages((prev) => [
        ...prev,
        { id: uuid(), role: "assistant", content: reply, ...(res.options?.length ? { options: res.options } : {}) },
      ])
      if (navigateTo) {
        setOpen(false)
        router.push(navigateTo as never)
        return
      }
      if (res.action && res.action.kind !== "query" && res.action.kind !== "navigate") setPending(res.action)
    },
    [loadData, activeProfile, getToken],
  )

  const send = useCallback(
    async (textArg: string) => {
      const text = textArg.trim()
      if (!text || busy || !user || !activeProfile) return
      setPending(null)
      const next: ChatMessage[] = [...messages, { id: uuid(), role: "user", content: text }]
      setMessages(next)
      setBusy(true)
      try {
        await converse(next, 0)
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          { id: uuid(), role: "assistant", content: err instanceof Error ? err.message : "Something went wrong. Please try again." },
        ])
      } finally {
        setBusy(false)
      }
    },
    [messages, busy, user, activeProfile, converse],
  )

  const confirm = useCallback(async () => {
    if (!pending || busy || !user || !activeProfile) return
    setBusy(true)
    const kind = pending.kind
    try {
      const { receipt, undo } = await executeAssistantAction(pending, { userId: user.id, profileId: activeProfile.id, getToken })
      breaker.current.recordSuccess(kind)
      setPending(null)
      setMessages((prev) => [...prev, { id: uuid(), role: "assistant", content: receipt, receipt, undo }])
      qc.invalidateQueries()
    } catch (err) {
      // Retrying the same action would fail identically, so drop the card with the reason.
      const tripped = breaker.current.recordFailure(kind)
      setPending(null)
      const reason = err instanceof Error ? err.message : "unknown error"
      setMessages((prev) => [
        ...prev,
        {
          id: uuid(),
          role: "assistant",
          content: tripped
            ? `Couldn't do that: ${reason}. This has failed three times in a row, so I'll stop retrying. Please check the details or do it from the page directly.`
            : `Couldn't do that: ${reason}`,
        },
      ])
    } finally {
      setBusy(false)
    }
  }, [pending, busy, user, activeProfile, qc, getToken])

  const undo = useCallback(
    async (msg: ChatMessage) => {
      if (!msg.undo || msg.undone || busy) return
      setBusy(true)
      try {
        await undoAssistantAction(msg.undo, getToken)
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, undone: true } : m)))
        qc.invalidateQueries()
      } catch (err) {
        setMessages((prev) => [...prev, { id: uuid(), role: "assistant", content: `Couldn't undo that: ${err instanceof Error ? err.message : "unknown error"}` }])
      } finally {
        setBusy(false)
      }
    },
    [busy, qc, getToken],
  )

  const value: AssistantValue = {
    open: () => setOpen(true),
    close: () => setOpen(false),
    isOpen,
    messages,
    pending,
    busy,
    send,
    confirm,
    cancelPending: () => setPending(null),
    undo,
    sessions: sessions.filter((s) => s.id !== sessionId),
    openSession: (s) => {
      setSessionId(s.id)
      setMessages(s.messages)
      setPending(null)
    },
    newChat: () => {
      setSessionId(uuid())
      setMessages([])
      setPending(null)
    },
  }

  return (
    <AssistantContext.Provider value={value}>
      {children}
      {isOpen && user && activeProfile && <AssistantSheet />}
    </AssistantContext.Provider>
  )
}
