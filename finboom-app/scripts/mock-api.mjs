// DEVELOPMENT ONLY. Stands in for the website's API in sample mode, so the assistant, SIP and blog-admin
// flows can be tried without signing in. Replies copy the website's response shapes; everything is made up
// and lives in memory. The assistant picks a canned action from keywords: it does not test the real model.
//   1. npm run mock-api
//   2. Create .env.development.local (gitignored; it overrides .env.local in development only) with:
//        EXPO_PUBLIC_UI_PREVIEW=true
//        EXPO_PUBLIC_API_BASE_URL=http://localhost:4010
//   3. adb reverse tcp:4010 tcp:4010, then npx expo start --dev-client --clear
//   4. Delete .env.development.local to go back to real sign-in.

import { createServer } from "node:http"
import { randomUUID } from "node:crypto"

const SIPS = { sp1: ["Parag Parikh Flexi Cap", 10000], sp2: ["UTI Nifty 50 Index", 5000] } // same ids as src/dev/preview.ts
const payments = []
const topics = [{ id: "q1", title: "How to plan your tax before March", source: "seed" }, { id: "q2", title: "Gold ETF or sovereign gold bond", source: "seed" }]
let posted = 41

function assistant({ messages, context }) {
  const text = messages.at(-1).content.toLowerCase()
  const recent = (word) => context.recentTransactions.find((t) => t.description?.toLowerCase().includes(word))
  if (text.startsWith("[data]")) return { reply: "Here is what I found in your transactions." }
  if (text.includes("fail")) return null
  if (text.includes("delete")) {
    const t = recent("streaming")
    return t ? { reply: "Delete this transaction?", action: { kind: "delete_transaction", transaction_id: t.id, summary: `₹${t.amount} · ${t.description}` } } : { reply: "I can't find it." }
  }
  if (text.includes("change")) {
    const t = recent("tea")
    return t ? { reply: "Change it to ₹450?", action: { kind: "update_transaction", transaction_id: t.id, amount: 450, summary: `${t.description} to ₹450` } } : { reply: "I can't find it." }
  }
  if (text.includes("sip")) {
    const s = context.sips.find((x) => !x.paidThisMonth)
    return s ? { reply: `Mark ${s.name} paid?`, action: { kind: "mark_sip_paid", sip_id: s.id, month: context.month, summary: `${s.name} paid for ${context.month}` } } : { reply: "All SIPs are paid." }
  }
  if (text.includes("search")) return { reply: "Looking that up.", action: { kind: "query", scope: "transactions", category: "food", summary: "Food" } }
  if (text.includes("open")) return { reply: "Opening Budget.", action: { kind: "navigate", path: "/dashboard/budget", summary: "Budget" } }
  if (text.includes("asset")) return { reply: "Add this asset?", action: { kind: "add_asset", name: "Mock fund", asset_class: "mutual_funds", current_value: 5000, invested_value: 4000, summary: "Mock fund · ₹5,000" } }
  if (text.includes("budget")) return { reply: "Set this budget?", action: { kind: "set_budget", category: "food", amount: 3000, month: context.month, summary: "Food budget ₹3,000" } }
  if (text.includes("untracked")) return { reply: "Add this expense?", action: { kind: "add_transaction", type: "expense", amount: 80, category: "food", description: "Mock snack", date: context.today, account_id: null, summary: "₹80 expense · Mock snack" } }
  if (text.includes("add")) return { reply: "Add this expense?", action: { kind: "add_transaction", type: "expense", amount: 120, category: "food", description: "Mock coffee", date: context.today, account_id: "a-cash", summary: "₹120 expense · Mock coffee · Cash" } }
  return { reply: "Which one do you mean?", options: ["Add a coffee", "Open budget"] }
}

function sip(method, body) {
  if (method === "DELETE") {
    const i = payments.findIndex((p) => p.id === body.paymentId)
    if (i < 0) return [404, { error: "Payment not found" }]
    payments.splice(i, 1)
    return [200, { success: true }]
  }
  const found = SIPS[body.sipId]
  if (!found) return [404, { error: "SIP not found" }]
  const existing = payments.find((p) => p.sip_id === body.sipId && p.month === body.monthKey)
  if (existing && (body.skip || existing.status !== "skipped")) return [409, { error: "Already recorded for this month", payment: existing }]
  if (existing) payments.splice(payments.indexOf(existing), 1)
  const [name, amount] = found
  const base = { id: randomUUID(), user_id: "preview-user", sip_id: body.sipId, month: body.monthKey, created_at: new Date().toISOString() }
  if (body.skip) {
    const payment = { ...base, paid_date: `${body.monthKey}-01`, amount: 0, status: "skipped", transaction_id: null }
    payments.push(payment)
    return [200, { payment, skipped: true }]
  }
  const transaction = { id: randomUUID(), user_id: "preview-user", profile_id: "preview-profile", type: "expense", category: "investment", amount, description: `SIP: ${name}`, date: body.paidDate, currency: "INR", created_at: base.created_at }
  const payment = { ...base, paid_date: body.paidDate, amount, status: "paid", transaction_id: transaction.id }
  payments.push(payment)
  return [200, { transaction, payment }]
}

function route(method, path, body) {
  if (path === "/api/assistant") {
    const reply = assistant(body)
    return reply ? [200, reply] : [502, { error: "The assistant is unavailable right now. Please try again." }]
  }
  if (path === "/api/sip-payments") return sip(method, body)
  const admin = "/api/admin/blog-automation"
  if (path === `${admin}/status`) {
    return [200, { queueEnabled: true, nextTopic: topics[0] ?? null, pendingCount: topics.length, postedCount: posted, lastAutoPost: { title: "Sample post", slug: "sample-post", postedAt: new Date(Date.now() - 5 * 3_600_000).toISOString() } }]
  }
  if (path === `${admin}/suggestions`) return [200, { groups: [{ category: "tax", label: "Tax", ideas: ["80c limit for 2027", "old or new tax regime"] }] }]
  if (path === `${admin}/topics` && method === "POST") { topics.unshift({ id: randomUUID(), title: body.title, source: "manual" }); return [200, { ok: true }] }
  if (path === `${admin}/topics` && method === "PATCH") { topics.splice(topics.findIndex((t) => t.id === body.id), 1); return [200, { ok: true }] }
  if (path === `${admin}/trigger`) { const t = topics.shift(); posted++; return [200, { ok: true, published: true, title: t?.title ?? "Sample post", slug: "sample-post" }] }
  if (path === "/api/blog/generate") return [200, { title: `Guide: ${body.topic}`, category: "guides", excerpt: "A made-up draft.", content: "## First step\n\nSome **bold** advice.\n\n- One\n- Two", keywords: ["sample"] }]
  if (path === "/api/blog/publish") return [200, { success: true }]
  return [404, { error: "Not mocked" }]
}

createServer((req, res) => {
  let raw = ""
  req.on("data", (c) => (raw += c))
  req.on("end", () => {
    let status = 500, reply = { error: "Bad mock request" }
    try {
      const path = req.url.split("?")[0]
      const ok = path.startsWith("/api/") && req.headers.authorization === "Bearer mock-token"
      ;[status, reply] = ok ? route(req.method, path, raw ? JSON.parse(raw) : {}) : [401, { error: "Unauthorized" }]
      console.log(status, req.method, path, raw.length > 300 ? `(${raw.length} bytes)` : raw)
    } catch (e) { console.log("error", e.message) }
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(reply))
  })
}).listen(4010, "127.0.0.1", () => console.log("Mock API on http://localhost:4010"))
