/**
 * Tiny UI-agnostic event bus for the offline data layer.
 *
 * React Native swap for the web's `window.dispatchEvent(new CustomEvent(...))`.
 * Keeps the data layer free of React imports while guaranteeing no write fails
 * silently — a top-level listener (WriteErrorToaster) surfaces a toast.
 */
type WriteErrorHandler = (message: string) => void

const handlers = new Set<WriteErrorHandler>()

export function onWriteError(fn: WriteErrorHandler): () => void {
  handlers.add(fn)
  return () => handlers.delete(fn)
}

export function emitWriteError(message: string): void {
  handlers.forEach((fn) => fn(message))
}
