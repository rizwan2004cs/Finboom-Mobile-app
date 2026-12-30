// The outside world the offline code talks to: connection, server and error messages.
import { randomUUID as uuid } from "node:crypto"
export const world = { online: true, mode: "ok" as "ok" | "down" | "lostReply" | "reject", rows: new Map<string, any>(), errors: [] as string[] }
export const randomUUID = () => uuid()
export const isOnline = () => world.online
export const emitWriteError = (m: string) => void world.errors.push(m)
export const PREVIEW = false
export const AppState = { addEventListener: () => ({ remove() {} }) }
export default { addEventListener: () => () => {} }

class Query {
  op = "select"; payload: any; filters: [string, any][] = []; slice: [number, number] = [0, 999]; one = false
  select() { return this }
  insert(p: any) { this.op = "insert"; this.payload = p; return this }
  update(p: any) { this.op = "update"; this.payload = p; return this }
  delete() { this.op = "delete"; return this }
  eq(k: string, v: any) { this.filters.push([k, v]); return this }
  gte() { return this }
  order() { return this }
  limit(n: number) { this.slice = [0, n - 1]; return this }
  range(a: number, b: number) { this.slice = [a, Math.min(b, a + 999)]; return this }
  single() { this.one = true; return this }
  run() {
    if (world.mode === "down") return { data: null, error: { message: "Network request failed", code: "" } }
    if (this.op !== "select" && world.mode === "reject") return { data: null, error: { message: "not allowed", code: "42501" } }
    const hit = [...world.rows.values()].filter((r) => this.filters.every(([k, v]) => r[k] === v))
    let data: any[] = hit
    if (this.op === "insert") {
      const row = { id: uuid(), ...this.payload }
      if (world.rows.has(row.id)) return { data: null, error: { message: 'duplicate key value violates unique constraint "transactions_pkey"', code: "23505" } }
      world.rows.set(row.id, row); data = [row]
    } else if (this.op === "update") data = hit.map((r) => { const n = { ...r, ...this.payload }; world.rows.set(n.id, n); return n })
    else if (this.op === "delete") hit.forEach((r) => world.rows.delete(r.id))
    else data = hit.slice(this.slice[0], this.slice[1] + 1)
    if (this.op !== "select" && world.mode === "lostReply") return { data: null, error: { message: "Network request failed", code: "" } }
    return { data: this.one ? data[0] : data, error: null }
  }
  then(ok: any, no: any) { return Promise.resolve(this.run()).then(ok, no) }
}
export const createClient = () => ({ from: () => new Query() })
