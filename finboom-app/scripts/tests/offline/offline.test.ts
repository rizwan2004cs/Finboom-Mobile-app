// Runs the real save, queue and sync code against a fake server.
import { fetchTable, insertRow, updateRow } from "@/lib/offline/data"
import { replayQueue } from "@/lib/offline/sync"
import { getPendingCount } from "@/lib/offline/queue"
import { clearAllStores } from "@/lib/offline/db"
import { world } from "./env"

let failed = 0
const ok = (name: string, pass: boolean) => { console.log(pass ? "ok  " : "FAIL", name); if (!pass) failed++ }
const reset = async () => { await clearAllStores(); world.rows.clear(); world.errors.length = 0; world.online = true; world.mode = "ok" }
const add = (amount: number, profile_id = "p1") => insertRow("transactions", { user_id: "u", profile_id, amount })
console.error = console.warn = () => {}

await reset(); world.mode = "down"; await add(100)
for (let i = 0; i < 10; i++) await replayQueue()
ok("ten syncs on a bad connection never lose the entry", (await getPendingCount()) === 1 && world.errors.length === 0)
world.mode = "ok"; await replayQueue()
ok("it reaches the server once the connection is back", world.rows.size === 1 && (await getPendingCount()) === 0)

await reset(); world.online = false
const row = (await add(100)).data as { id: string }
await updateRow("transactions", row.id, { amount: 250 })
world.online = true; await replayQueue()
ok("an entry added and edited offline arrives with the edit", world.rows.size === 1 && world.rows.get(row.id)?.amount === 250)

await reset(); world.mode = "lostReply"; await add(100); world.mode = "ok"; await replayQueue()
ok("a lost reply doesn't save the entry twice", world.rows.size === 1 && (await getPendingCount()) === 0)

await reset(); world.online = false; await add(100); world.online = true; world.mode = "reject"
for (let i = 0; i < 3; i++) await replayQueue()
ok("a change the server refuses is dropped, and the user is told", (await getPendingCount()) === 0 && world.errors.length === 1)

await reset(); await add(1, "p1"); await add(2, "p2"); world.mode = "down"
const mine = await fetchTable<{ profile_id: string }>("transactions", "u", { filters: [{ column: "profile_id", op: "eq", value: "p1" }] })
ok("a failed request never mixes profiles", mine.length === 1 && mine[0].profile_id === "p1")

await reset(); for (let i = 0; i < 2300; i++) world.rows.set(`r${i}`, { id: `r${i}`, user_id: "u" })
ok("all rows load when there are more than 1,000", (await fetchTable("transactions", "u")).length === 2300)

console.log(failed ? `${failed} FAILED` : "ALL PASSED")
process.exit(failed ? 1 : 0)
