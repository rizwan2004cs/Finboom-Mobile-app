// Past chats, kept on this phone only, per user and profile. Signing out removes them.

import AsyncStorage from "@react-native-async-storage/async-storage"
import type { ChatMessage } from "@/providers/assistant-context"

const PREFIX = "finboom_assistant_sessions_"
const SESSION_LIMIT = 15
const MESSAGE_LIMIT = 40

export interface ChatSession { id: string; title: string; updatedAt: string; messages: ChatMessage[] }

const keyFor = (userId: string, profileId: string) => `${PREFIX}${userId}_${profileId}`

export async function loadSessions(userId: string, profileId: string): Promise<ChatSession[]> {
  try {
    const list = JSON.parse((await AsyncStorage.getItem(keyFor(userId, profileId))) ?? "[]")
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export async function saveSession(userId: string, profileId: string, id: string, messages: ChatMessage[]): Promise<ChatSession[]> {
  const title = messages.find((m) => m.role === "user" && !m.hidden)?.content.slice(0, 60) ?? "Chat"
  const others = (await loadSessions(userId, profileId)).filter((s) => s.id !== id)
  const next = [{ id, title, updatedAt: new Date().toISOString(), messages: messages.slice(-MESSAGE_LIMIT) }, ...others].slice(0, SESSION_LIMIT)
  await AsyncStorage.setItem(keyFor(userId, profileId), JSON.stringify(next)).catch(() => {})
  return next
}

export async function clearSessions() {
  const keys = (await AsyncStorage.getAllKeys().catch(() => [])).filter((k) => k.startsWith(PREFIX))
  for (const k of keys) await AsyncStorage.removeItem(k).catch(() => {})
}
