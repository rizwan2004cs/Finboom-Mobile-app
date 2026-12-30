// Mark a SIP paid or skipped for a month, or undo a skip, through the website's own endpoint: it creates the
// Investment expense and the payment row together, so the two apps can never disagree or pay twice.

import { put, remove } from "@/lib/offline/db"
import { sipPaidDate } from "@/lib/finance/sip-date"
import type { Sip, SipPayment, Transaction } from "@/lib/types"

const API = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "")

type GetToken = () => Promise<string | null>
interface Reply { payment?: SipPayment; transaction?: Transaction; error?: string }

/** Resolves to an error message, or null when it worked. */
async function send(getToken: GetToken, method: "POST" | "DELETE", body: object, apply: (r: Reply) => Promise<void>, strict = false): Promise<string | null> {
  try {
    const token = await getToken()
    if (!token || !API) return "Sign in again to update SIPs."
    const res = await fetch(`${API}/api/sip-payments`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    })
    const reply = (await res.json().catch(() => ({}))) as Reply
    // 409 = already recorded, for example on the website: take the server's row instead of failing.
    if (!res.ok && !(res.status === 409 && reply.payment)) return reply.error ?? "Couldn't update this SIP. Try again."
    await apply(reply)
    if (strict && res.status === 409) return "This SIP is already marked for that month."
    return null
  } catch {
    return "Go online to update SIPs."
  }
}

const store = async (r: Reply) => {
  if (r.transaction) await put("transactions", r.transaction)
  if (r.payment) await put("sip_payments", r.payment)
}

/** Undo "paid": the server also removes the expense it created, so drop both copies here. */
export const unmarkSip = (getToken: GetToken, payment: SipPayment) =>
  send(getToken, "DELETE", { paymentId: payment.id }, async () => {
    if (payment.transaction_id) await remove("transactions", payment.transaction_id)
    await remove("sip_payments", payment.id)
  })

export const markSipPaid = (getToken: GetToken, sip: Sip, monthKey: string, paidDate: string, strict = false) =>
  send(getToken, "POST", { sipId: sip.id, monthKey, paidDate: sipPaidDate(sip.sip_day, monthKey, paidDate) }, store, strict)

export const skipSip = (getToken: GetToken, sip: Sip, monthKey: string) =>
  send(getToken, "POST", { sipId: sip.id, monthKey, skip: true }, store)

export const undoSkip = (getToken: GetToken, payment: SipPayment) =>
  send(getToken, "DELETE", { paymentId: payment.id }, () => remove("sip_payments", payment.id))
