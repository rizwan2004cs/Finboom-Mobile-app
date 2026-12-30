// This month's SIPs: mark each paid (adds the Investment expense) or skip it. Same card as the website's.

import { useState } from "react"
import { StyleSheet, View } from "react-native"
import { useApiToken } from "@/hooks/use-auth"
import { useQueryClient } from "@tanstack/react-query"
import { GlassCard } from "@/components/ui/glass-card"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { useToast } from "@/components/toast"
import { MOCK_API, PREVIEW } from "@/dev/preview"
import { RADIUS, useTheme } from "@/theme"
import { useCurrency } from "@/hooks/use-currency"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { sipAppliesToMonth, sipStatusForMonth } from "@/lib/finance/monthly-cashflow"
import { markSipPaid, skipSip, undoSkip } from "@/lib/finance/sip-payments"
import { ordinal } from "@/lib/finance/format"
import type { Sip, SipPayment, Transaction } from "@/lib/types"

export function SipChecklist({ sips, payments, transactions, month: shownMonth }: { sips: Sip[]; payments: SipPayment[]; transactions: Transaction[]; month?: string }) {
  const t = useTheme()
  const toast = useToast()
  const qc = useQueryClient()
  const { getToken } = useApiToken()
  const { formatCompact } = useCurrency()
  const [busy, setBusy] = useState(false)

  const today = todayLocalISO()
  const month = shownMonth ?? today.slice(0, 7)
  const active = sips.filter((s) => s.active && sipAppliesToMonth(s, month))
  const { unpaid, paid, skipped } = sipStatusForMonth(active, payments, month, transactions)
  if (active.length === 0 || (unpaid.length === 0 && skipped.length === 0)) return null

  const run = async (jobs: (() => Promise<string | null>)[]) => {
    if (busy) return
    if (PREVIEW && !MOCK_API) return toast.error("Sign in to update SIPs.")
    setBusy(true)
    let failed: string | null = null
    for (const job of jobs) failed = (await job()) ?? failed
    for (const key of ["sip_payments", "transactions"]) qc.invalidateQueries({ queryKey: [key] })
    setBusy(false)
    if (failed) toast.error(failed)
  }
  const pay = (s: Sip) => () => markSipPaid(getToken, s, month, today)

  const button = (label: string, onPress: () => void, primary = false) => (
    <Pressable
      onPress={onPress}
      disabled={busy}
      hitSlop={{ top: 8, bottom: 8 }}
      style={[styles.btn, { backgroundColor: primary ? t.ink : t.surface, borderColor: primary ? t.ink : t.border, opacity: busy ? 0.5 : 1 }]}
      accessibilityRole="button"
    >
      <Text style={[styles.btnText, { color: primary ? t.canvas : t.ink }]}>{label}</Text>
    </Pressable>
  )

  return (
    <GlassCard padding={16}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: t.ink }]}>SIPs · {new Date(`${month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</Text>
          <Text style={[styles.small, { color: t.inkFaint }]}>
            {paid.length + skipped.length}/{active.length} done{skipped.length ? ` · ${skipped.length} skipped` : ""}. Marking paid adds an Investment expense.
          </Text>
        </View>
        {unpaid.length > 1 && button("Mark all paid", () => run(unpaid.map(pay)), true)}
      </View>
      {unpaid.map((s) => (
        <View key={s.id} style={[styles.row, { backgroundColor: t.sunken }]}>
          <View style={styles.flex}>
            <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{s.fund_name || s.name}</Text>
            <Text style={[styles.small, { color: t.inkFaint }]}>{formatCompact(Number(s.amount))} · {ordinal(s.sip_day)}</Text>
          </View>
          {button("Skip", () => run([() => skipSip(getToken, s, month)]))}
          {button("Mark paid", () => run([pay(s)]), true)}
        </View>
      ))}
      {skipped.map((s) => {
        const row = payments.find((p) => p.sip_id === s.id && p.month === month)
        return (
          <View key={s.id} style={[styles.row, styles.skipped, { borderColor: t.border }]}>
            <View style={styles.flex}>
              <Text style={[styles.name, styles.strike, { color: t.inkFaint }]} numberOfLines={1}>{s.fund_name || s.name}</Text>
              <Text style={[styles.small, { color: t.inkFaint }]}>Skipped this month</Text>
            </View>
            {row && button("Undo", () => run([() => undoSkip(getToken, row)]))}
          </View>
        )
      })}
    </GlassCard>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { fontSize: 14, fontWeight: "600" },
  small: { fontSize: 12, lineHeight: 17 },
  row: { flexDirection: "row", alignItems: "center", gap: 6, padding: 12, borderRadius: RADIUS.control, marginTop: 10 },
  skipped: { borderWidth: 1, borderStyle: "dashed" },
  strike: { textDecorationLine: "line-through" },
  name: { fontSize: 14, fontWeight: "500" },
  btn: { minHeight: 32, justifyContent: "center", paddingHorizontal: 10, borderRadius: RADIUS.control, borderWidth: 1 },
  btnText: { fontSize: 12, fontWeight: "500" },
})
