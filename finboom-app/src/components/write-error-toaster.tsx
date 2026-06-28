// Bridges the offline data layer's write-error events to a toast, so no write
// fails silently even when callers ignore the returned `error`.

import { useEffect } from "react"
import { onWriteError } from "@/lib/offline"
import { useToast } from "@/components/toast"

export function WriteErrorToaster() {
  const toast = useToast()
  useEffect(() => {
    return onWriteError((message) => toast.error(message))
  }, [toast])
  return null
}
