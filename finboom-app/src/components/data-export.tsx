// Settings: save a copy of all your data as JSON or CSV, through the phone's share sheet.

import { useState } from "react"
import { StyleSheet, View } from "react-native"
import { GlassButton } from "@/components/ui/glass-button"
import { useToast } from "@/components/toast"
import { useUser } from "@/hooks/use-auth"
import { todayLocalISO } from "@/lib/accounts/account-actions"
import { toCsv } from "@/lib/finance/statement"
import { fetchTable } from "@/lib/offline"
import { shareText } from "@/lib/share-file"

const TABLES = ["profiles", "accounts", "assets", "liabilities", "transactions", "goals", "sips", "snapshots", "parties", "party_transactions", "budgets"]

export function DataExport() {
  const { user } = useUser()
  const toast = useToast()
  const [busy, setBusy] = useState<"json" | "csv" | null>(null)

  const run = async (format: "json" | "csv") => {
    if (!user || busy) return
    setBusy(format)
    try {
      const rows = await Promise.all(TABLES.map((name) => fetchTable<object>(name, user.id)))
      const data = Object.fromEntries(TABLES.map((name, i) => [name, rows[i]]))
      const name = `finboom-export-${todayLocalISO()}.${format}`
      if (format === "json") await shareText(name, JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2), "application/json")
      else await shareText(name, toCsv(data), "text/csv")
    } catch {
      toast.error("Couldn't export your data. Try again.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <View style={styles.row}>
      <GlassButton label="Export JSON" loading={busy === "json"} disabled={!!busy} onPress={() => run("json")} style={styles.flex} />
      <GlassButton label="Export CSV" loading={busy === "csv"} disabled={!!busy} onPress={() => run("csv")} style={styles.flex} />
    </View>
  )
}

const styles = StyleSheet.create({ row: { flexDirection: "row", gap: 10 }, flex: { flex: 1 } })
