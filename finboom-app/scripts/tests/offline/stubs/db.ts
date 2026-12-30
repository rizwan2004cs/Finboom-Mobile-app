// In-memory stand-in for the SQLite store.
type Row = Record<string, any>
export type StoreName = string
export type DataStore = string
export const DATA_STORES = ["transactions"]
const stores: Record<string, Map<string, Row>> = {}
const meta = new Map<string, any>()
const store = (n: string) => (stores[n] ??= new Map())
const key = (r: Row) => r.queue_id ?? r.id
export const getAll = async <T,>(n: string) => [...store(n).values()] as T[]
export const getById = async <T,>(n: string, id: string) => store(n).get(id) as T | undefined
export const put = async (n: string, r: any) => void store(n).set(key(r), r)
export const bulkPut = async (n: string, rows: any[]) => rows.forEach((r) => store(n).set(key(r), r))
export const putAll = async (n: string, rows: any[]) => { store(n).clear(); await bulkPut(n, rows) }
export const remove = async (n: string, id: string) => void store(n).delete(id)
export const getMeta = async (k: string) => meta.get(k)
export const setMeta = async (k: string, v: any) => void meta.set(k, v)
export const clearAllStores = async () => { Object.values(stores).forEach((s) => s.clear()); meta.clear() }
