// Calls the website's admin-only blog endpoints. The server checks the account's role on every call; the
// role read here only decides whether to show the screens.

import { useAuth } from "@clerk/clerk-expo"
import { useUser } from "@/hooks/use-auth"

const API = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "")

export function useBlogAdmin() {
  const { user } = useUser()
  const { getToken } = useAuth()

  const call = async <T,>(path: string, method = "GET", body?: object): Promise<T> => {
    const token = await getToken()
    if (!token || !API) throw new Error("Sign in again to manage the blog.")
    let res: Response
    try {
      res = await fetch(`${API}${path}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body && { "Content-Type": "application/json" }) },
        body: body && JSON.stringify(body),
      })
    } catch {
      throw new Error("Network error. Check your connection.")
    }
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      if (res.status === 403) throw new Error("This account isn't a blog admin.")
      const message = String(data.error ?? "Something went wrong. Try again.")
      throw new Error(message.length > 240 ? `${message.slice(0, 240)}...` : message)
    }
    return data as T
  }

  return { isAdmin: user?.role === "admin" || user?.role === "editor", call }
}
