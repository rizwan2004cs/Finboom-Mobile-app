// Talks to the website's assistant endpoint with the signed-in user's Clerk token. The server turns
// the conversation into a reply and at most one validated action; nothing is written until the user
// confirms it in the app.

import type { AssistantContext, AssistantMessage, AssistantResponse } from "./actions"

export async function askAssistant(
  apiBase: string,
  token: string,
  messages: AssistantMessage[],
  context: AssistantContext,
  signal?: AbortSignal,
): Promise<AssistantResponse> {
  if (!apiBase) throw new Error("The assistant isn't configured in this build.")
  let res: Response
  try {
    res = await fetch(`${apiBase.replace(/\/$/, "")}/api/assistant`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ messages, context }),
      signal,
    })
  } catch {
    throw new Error("Can't reach FinBoom right now. Check your connection and try again.")
  }
  const data = (await res.json().catch(() => ({}))) as AssistantResponse & { error?: string }
  if (!res.ok) throw new Error(data.error || "The assistant is unavailable right now. Please try again.")
  return data
}
