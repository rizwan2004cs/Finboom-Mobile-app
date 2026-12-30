// Shared types and the React context for the assistant. Kept separate from the provider so the chat
// sheet can use them without importing the provider (which renders the sheet).

import { createContext, useContext } from "react"
import type { AssistantMessage } from "@/lib/assistant/actions"
import type { ChatSession } from "@/lib/assistant/sessions"
import type { PendingAction, UndoPlan } from "@/lib/assistant/execute"

export type ChatMessage = AssistantMessage & {
  id: string
  receipt?: string
  undo?: UndoPlan
  undone?: boolean
  /** "[DATA] ..." lookup results are sent to the model but never shown. */
  hidden?: boolean
  /** Quick-reply chips for multiple-choice questions. */
  options?: string[]
}

export interface AssistantValue {
  open: () => void
  close: () => void
  isOpen: boolean
  messages: ChatMessage[]
  pending: PendingAction | null
  busy: boolean
  send: (text: string) => Promise<void>
  confirm: () => Promise<void>
  cancelPending: () => void
  undo: (msg: ChatMessage) => Promise<void>
  newChat: () => void
  /** Earlier chats on this phone, newest first. */
  sessions: ChatSession[]
  openSession: (s: ChatSession) => void
}

export const AssistantContext = createContext<AssistantValue | null>(null)

export function useAssistant(): AssistantValue {
  const v = useContext(AssistantContext)
  if (!v) throw new Error("useAssistant must be used within AssistantProvider")
  return v
}
