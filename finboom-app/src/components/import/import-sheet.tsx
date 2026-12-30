// Portfolio import bottom-sheet. React Native port of the web ImportModal:
// pick a .csv/.xlsx broker/MF statement, auto-detect columns, review, and bulk
// insert as assets (converted to INR). Same 4-step flow: upload -> mapping ->
// preview -> done.

import { useState, useCallback, useMemo } from "react"
import { View, StyleSheet, Modal, ScrollView, ActivityIndicator } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import * as DocumentPicker from "expo-document-picker"
import * as FileSystem from "expo-file-system/legacy"
import { X, Upload, CheckCircle, AlertTriangle, ChevronRight } from "lucide-react-native"
import { useQueryClient } from "@tanstack/react-query"
import { useTheme } from "@/theme"
import { useApiToken, useUser } from "@/hooks/use-auth"
import { useOfflineQuery } from "@/hooks/use-offline-query"
import { useProfile } from "@/hooks/use-profile"
import { useCurrency } from "@/hooks/use-currency"
import { insertRow, updateRow } from "@/lib/offline"
import { GlassButton } from "@/components/ui/glass-button"
import { ASSET_CLASSES, type AssetClassId } from "@/lib/constants"
import type { Asset } from "@/lib/types"
import {
  readWorkbookTablesFromBase64,
  pickHoldingTables,
  type RawTable,
} from "@/lib/import/parse-workbook"
import {
  buildColumnMapping,
  headerForField,
  IMPORT_FIELD_LABELS,
  type ColumnMapping,
  type ImportField,
} from "@/lib/import/column-mapper"
import { parseAmount } from "@/lib/import/parse-amount"
import { inferAssetClass } from "@/lib/import/asset-class-infer"

type PreviewRow = {
  index: number
  name: string
  isin?: string
  asset_class: AssetClassId
  units?: number
  current_value: number
  invested_value: number
  currency: string
  skipReason?: string
  existingId?: string
  existingNotes?: string | null
}

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD"]
const FIELD_OPTIONS = Object.keys(IMPORT_FIELD_LABELS) as ImportField[]
const TOTAL_ROW_REGEX = /^(total|grand total|sub ?total|portfolio total|net total)\b/
const API_BASE = process.env.EXPO_PUBLIC_API_BASE_URL ?? ""

function signatureOf(t: RawTable) {
  return t.headers.join("|")
}

// Pick the best holdings table; merge sibling sheets that share the same header
// layout. Sheets with a different layout are reported, never silently dropped.
function chooseTable(tables: RawTable[]): { table: RawTable | null; skippedSheets: string[] } {
  const holdings = pickHoldingTables(tables)
    .slice()
    .sort((a, b) => b.rows.length - a.rows.length)
  if (holdings.length === 0) return { table: null, skippedSheets: [] }

  const primary = holdings[0]
  const sig = signatureOf(primary)
  const merged: RawTable = { sheet: primary.sheet, headers: primary.headers, rows: [...primary.rows] }
  const skippedSheets: string[] = []
  for (const t of holdings.slice(1)) {
    if (signatureOf(t) === sig) merged.rows.push(...t.rows)
    else skippedSheets.push(t.sheet)
  }
  return { table: merged, skippedSheets }
}

// Lightweight option picker rendered as a centered modal list.
function OptionPicker({
  visible,
  title,
  options,
  onSelect,
  onClose,
}: {
  visible: boolean
  title: string
  options: { value: string; label: string }[]
  onSelect: (value: string) => void
  onClose: () => void
}) {
  const t = useTheme()
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.pickerBackdrop} onPress={onClose} />
      <View style={styles.pickerWrap} pointerEvents="box-none">
        <View style={[styles.pickerCard, { backgroundColor: t.canvas, borderColor: t.border }]}>
          <Text style={[styles.pickerTitle, { color: t.ink }]}>{title}</Text>
          <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
            {options.map((opt) => (
              <Pressable
                key={opt.value}
                style={[styles.pickerRow, { borderBottomColor: t.border }]}
                onPress={() => {
                  onSelect(opt.value)
                  onClose()
                }}
              >
                <Text style={[styles.pickerRowText, { color: t.ink }]}>{opt.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

export function ImportSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const { formatCompact, toINR } = useCurrency()
  const { getToken } = useApiToken()
  const { user } = useUser()
  const { activeProfile } = useProfile()
  const queryClient = useQueryClient()

  const [step, setStep] = useState<"upload" | "mapping" | "preview" | "done">("upload")
  const [fileName, setFileName] = useState("")
  const [error, setError] = useState("")
  const [reading, setReading] = useState(false)
  const [table, setTable] = useState<RawTable | null>(null)
  const [mapping, setMapping] = useState<ColumnMapping>({})
  const [confidence, setConfidence] = useState(1)
  const [extraSheets, setExtraSheets] = useState<string[]>([])
  const [currency, setCurrency] = useState("INR")
  const [rowClass, setRowClass] = useState<Record<number, AssetClassId>>({})
  const [excluded, setExcluded] = useState<Set<number>>(new Set())
  const [importing, setImporting] = useState(false)
  const [importedCount, setImportedCount] = useState(0)
  const [updatedCount, setUpdatedCount] = useState(0)

  // Active picker: maps a header to a field, a row to an asset class, or currency.
  const [headerPicker, setHeaderPicker] = useState<string | null>(null)
  const [classPicker, setClassPicker] = useState<number | null>(null)
  const [currencyPicker, setCurrencyPicker] = useState(false)

  const reset = useCallback(() => {
    setStep("upload")
    setFileName("")
    setError("")
    setTable(null)
    setMapping({})
    setConfidence(1)
    setExtraSheets([])
    setCurrency("INR")
    setRowClass({})
    setExcluded(new Set())
    setImportedCount(0)
  }, [])

  const close = useCallback(() => {
    onClose()
    setTimeout(reset, 250)
  }, [onClose, reset])

  // Optional AI mapping fallback for low-confidence files (sends only headers +
  // 5 sample rows to the web API). Heuristic mapping stays on any failure.
  const tryAiMapping = useCallback(async (tbl: RawTable) => {
    if (!API_BASE) return
    try {
      const res = await fetch(`${API_BASE}/api/import/parse`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${await getToken()}` },
        body: JSON.stringify({ headers: tbl.headers, sampleRows: tbl.rows.slice(0, 5) }),
      })
      const data = await res.json()
      if (res.ok && data.mapping) setMapping(data.mapping)
    } catch {
      // keep heuristic mapping
    }
  }, [getToken])

  const handlePick = useCallback(async () => {
    setError("")
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          "text/csv",
          "text/comma-separated-values",
          "application/vnd.ms-excel",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "application/octet-stream",
          "*/*",
        ],
        copyToCacheDirectory: true,
        multiple: false,
      })
      if (result.canceled || !result.assets?.[0]) return
      const file = result.assets[0]
      setFileName(file.name)
      setReading(true)

      const base64 = await FileSystem.readAsStringAsync(file.uri, {
        encoding: FileSystem.EncodingType.Base64,
      })
      const tables = readWorkbookTablesFromBase64(base64)
      const { table: chosen, skippedSheets } = chooseTable(tables)
      if (!chosen || chosen.rows.length === 0) {
        setError("Couldn't find any holdings here. Make sure the file has a header row with names and values.")
        return
      }

      const { mapping: guessed, confidence: conf } = buildColumnMapping(chosen.headers, chosen.rows)
      setTable(chosen)
      setMapping(guessed)
      setConfidence(conf)
      setExtraSheets(skippedSheets)
      setRowClass({})
      setExcluded(new Set())

      const ccyHeader = headerForField(guessed, "currency")
      if (ccyHeader) {
        const firstVal = chosen.rows
          .map((r) => String(r[ccyHeader] ?? "").toUpperCase().trim())
          .find(Boolean)
        const code = firstVal && CURRENCIES.find((c) => firstVal.includes(c))
        if (code) setCurrency(code)
      }

      setStep("mapping")
      if (conf < 0.5) void tryAiMapping(chosen)
    } catch {
      setError("Failed to read the file. Please pick a valid .csv or .xlsx export.")
    } finally {
      setReading(false)
    }
  }, [tryAiMapping])

  const setFieldForHeader = useCallback((header: string, field: ImportField) => {
    setMapping((prev) => {
      const next = { ...prev }
      if (field !== "none") {
        for (const h of Object.keys(next)) if (next[h] === field) next[h] = "none"
      }
      next[header] = field
      return next
    })
  }, [])

  // Assets already in THIS profile, by ISIN and by name. A matching row updates that asset, so importing
  // a newer statement refreshes values instead of skipping them or adding duplicates.
  const { data: owned = [], isFetched: ownedFetched } = useOfflineQuery<Asset>("assets", user?.id, {
    filters: activeProfile ? [{ column: "profile_id", op: "eq" as const, value: activeProfile.id }] : undefined,
    enabled: visible && !!activeProfile,
  })
  const existingAssets = useMemo(() => {
    const byKey = new Map<string, Asset>()
    for (const a of owned) {
      if (!a?.name) continue
      byKey.set(`name:${a.name.toLowerCase().trim()}`, a)
      const isin = a.notes?.match(/ISIN:\s*([A-Z0-9]+)/i)?.[1]
      if (isin) byKey.set(`isin:${isin.toUpperCase()}`, a)
    }
    return byKey
  }, [owned])

  const previewRows = useMemo<PreviewRow[]>(() => {
    if (!table) return []
    const h = (f: ImportField) => headerForField(mapping, f)
    const nameH = h("name")
    const isinH = h("isin")
    const unitsH = h("units")
    const priceH = h("price_nav")
    const avgH = h("avg_price")
    const invH = h("invested_value")
    const curH = h("current_value")
    const classH = h("asset_class")
    const folioH = h("folio")

    return table.rows.map((row, index) => {
      const name = nameH ? String(row[nameH] ?? "").trim() : ""
      const isin = isinH ? String(row[isinH] ?? "").trim() : ""
      const units = unitsH ? parseAmount(row[unitsH]) : 0
      const price = priceH ? parseAmount(row[priceH]) : 0
      const avg = avgH ? parseAmount(row[avgH]) : 0
      let invested = invH ? parseAmount(row[invH]) : 0
      let current = curH ? parseAmount(row[curH]) : 0
      if (!current && units && price) current = units * price
      if (!invested && units && avg) invested = units * avg

      const classText = classH ? String(row[classH] ?? "") : ""
      const hasFolio = folioH ? String(row[folioH] ?? "").trim() !== "" : false
      const hasNav = !!priceH && /nav/i.test(priceH)
      const asset_class = rowClass[index] ?? inferAssetClass({ name, isin, classText, hasFolio, hasNav })

      const lname = name.toLowerCase()
      let skipReason: string | undefined
      if (!name) skipReason = "No name"
      else if (TOTAL_ROW_REGEX.test(lname)) skipReason = "Total row"
      else if (current <= 0 && invested <= 0 && units <= 0) skipReason = "No value"

      const match = skipReason
        ? undefined
        : (isin ? existingAssets.get(`isin:${isin.toUpperCase()}`) : undefined) ?? existingAssets.get(`name:${lname.trim()}`)

      return {
        index,
        name,
        isin: isin || undefined,
        asset_class,
        units: units || undefined,
        current_value: Math.max(0, current),
        invested_value: Math.max(0, invested),
        currency,
        skipReason,
        existingId: match?.id,
        existingNotes: match?.notes,
      }
    })
  }, [table, mapping, rowClass, currency, existingAssets])

  const importableRows = useMemo(
    () => previewRows.filter((r) => !r.skipReason && !excluded.has(r.index)),
    [previewRows, excluded]
  )
  const skippedRows = useMemo(() => previewRows.filter((r) => r.skipReason), [previewRows])

  const toggleExcluded = (index: number) =>
    setExcluded((prev) => {
      const next = new Set(prev)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })

  async function handleImport() {
    if (!user || !activeProfile) return
    setImporting(true)
    let added = 0
    let updated = 0
    for (const r of importableRows) {
      if (r.existingId) {
        // Refresh the values only: the name, class and any notes the user wrote stay.
        const { error } = await updateRow("assets", r.existingId, {
          current_value: toINR(r.current_value, r.currency),
          invested_value: toINR(r.invested_value, r.currency),
          units: r.units ?? null,
          ...(r.isin && !r.existingNotes ? { notes: `ISIN: ${r.isin}` } : {}),
        })
        if (!error) updated += 1
        continue
      }
      const { error } = await insertRow("assets", {
        user_id: user.id,
        profile_id: activeProfile.id,
        name: r.name,
        asset_class: r.asset_class,
        current_value: toINR(r.current_value, r.currency),
        invested_value: toINR(r.invested_value, r.currency),
        units: r.units ?? null,
        currency: "INR",
        ...(r.isin ? { notes: `ISIN: ${r.isin}` } : {}),
      })
      if (!error) added += 1
    }
    setImportedCount(added)
    setUpdatedCount(updated)
    setImporting(false)
    queryClient.invalidateQueries({ queryKey: ["assets"] })
    setStep("done")
    setTimeout(close, 1600)
  }

  const sampleValue = (header: string) => {
    if (!table) return ""
    return table.rows.map((r) => String(r[header] ?? "").trim()).find(Boolean) ?? ""
  }

  const hasName = !!headerForField(mapping, "name")

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} />
      <View style={[styles.sheet, { backgroundColor: t.canvas, maxHeight: "92%" }]}>
        <View style={styles.handleWrap}>
          <View style={[styles.handle, { backgroundColor: t.inkFaint }]} />
        </View>
        <View style={[styles.header, { borderBottomColor: t.border }]}>
          <Text style={[styles.title, { color: t.ink }]}>Import Portfolio</Text>
          <Pressable onPress={close} style={[styles.closeBtn, { backgroundColor: t.glass }]}>
            <X size={16} color={t.ink} strokeWidth={2.5} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {step === "upload" && (
            <View style={{ gap: 16 }}>
              <Text style={[styles.muted, { color: t.inkMuted }]}>
                Upload any broker or mutual-fund statement (.csv or .xlsx). FinBoom auto-detects the
                columns — stocks, mutual funds, or a mixed export — and lets you review before importing.
              </Text>

              <Pressable
                onPress={handlePick}
                disabled={reading}
                style={[styles.dropzone, { borderColor: t.border }]}
              >
                {reading ? (
                  <ActivityIndicator color={t.ink} />
                ) : (
                  <>
                    <Upload size={28} color={t.inkMuted} />
                    <Text style={[styles.dropTitle, { color: t.ink }]}>Tap to choose a file</Text>
                    <Text style={[styles.dropHint, { color: t.inkFaint }]}>.csv, .xlsx, .xls supported</Text>
                  </>
                )}
              </Pressable>

              {!!error && (
                <View style={[styles.errorBox, { backgroundColor: "rgba(239,68,68,0.12)" }]}>
                  <AlertTriangle size={16} color="#dc2626" />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <Text style={[styles.fine, { color: t.inkFaint }]}>
                Groww: Stocks/MF → Holdings → Download statement. Zerodha: Console → Holdings → Download.
              </Text>
            </View>
          )}

          {step === "mapping" && table && (
            <View style={{ gap: 14 }}>
              <View style={styles.rowBetween}>
                <Text style={[styles.muted, { color: t.inkMuted, flex: 1 }]}>
                  Review how columns from <Text style={{ color: t.ink, fontWeight: "600" }}>{fileName}</Text> map to fields.
                </Text>
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: confidence >= 0.5 ? "rgba(16,185,129,0.14)" : "rgba(245,158,11,0.14)" },
                  ]}
                >
                  <Text style={{ fontSize: 12, fontWeight: "600", color: confidence >= 0.5 ? "#059669" : "#b45309" }}>
                    {Math.round(confidence * 100)}% match
                  </Text>
                </View>
              </View>

              {table.headers.map((header) => (
                <Pressable
                  key={header}
                  onPress={() => setHeaderPicker(header)}
                  style={[styles.mapRow, { backgroundColor: t.glass, borderColor: t.border }]}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.mapHeader, { color: t.ink }]} numberOfLines={1}>{header}</Text>
                    <Text style={[styles.mapSample, { color: t.inkFaint }]} numberOfLines={1}>
                      e.g. {sampleValue(header) || "—"}
                    </Text>
                  </View>
                  <View style={styles.mapField}>
                    <Text style={[styles.mapFieldText, { color: t.inkMuted }]}>
                      {IMPORT_FIELD_LABELS[mapping[header] ?? "none"]}
                    </Text>
                    <ChevronRight size={16} color={t.inkFaint} />
                  </View>
                </Pressable>
              ))}

              {!hasName && (
                <Text style={styles.warn}>Map a column to “Name” to continue.</Text>
              )}

              <View style={styles.footerRow}>
                <GlassButton label="Back" onPress={() => { setStep("upload"); setTable(null) }} style={{ flex: 1 }} />
                <GlassButton
                  label="Preview"
                  variant="primary"
                  disabled={!hasName}
                  onPress={() => setStep("preview")}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          )}

          {step === "preview" && (
            <View style={{ gap: 14 }}>
              <View style={styles.rowBetween}>
                <Text style={[styles.muted, { color: t.inkMuted }]}>
                  <Text style={{ color: t.ink, fontWeight: "700" }}>{importableRows.length}</Text> ready
                  {skippedRows.length > 0 ? ` · ${skippedRows.length} skipped` : ""}
                </Text>
                <Pressable
                  onPress={() => setCurrencyPicker(true)}
                  style={[styles.ccyPill, { backgroundColor: t.glass, borderColor: t.border }]}
                >
                  <Text style={{ fontSize: 13, fontWeight: "600", color: t.ink }}>{currency}</Text>
                  <ChevronRight size={14} color={t.inkFaint} />
                </Pressable>
              </View>

              {extraSheets.length > 0 && (
                <Text style={styles.warn}>
                  {extraSheets.length} other sheet(s) had a different layout and weren&apos;t imported:{" "}
                  {extraSheets.join(", ")}. Re-upload them separately.
                </Text>
              )}

              {importableRows.length === 0 ? (
                <Text style={[styles.muted, { color: t.inkMuted, textAlign: "center", paddingVertical: 16 }]}>
                  No rows to import. Check the column mapping.
                </Text>
              ) : (
                importableRows.map((row) => (
                  <View key={row.index} style={[styles.previewRow, { backgroundColor: t.glass, borderColor: t.border }]}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.mapHeader, { color: t.ink }]} numberOfLines={1}>{row.name}</Text>
                      <Pressable onPress={() => setClassPicker(row.index)} style={styles.classChip}>
                        <Text style={[styles.classChipText, { color: t.inkMuted }]} numberOfLines={1}>
                          {ASSET_CLASSES.find((c) => c.id === row.asset_class)?.label ?? row.asset_class}
                          {row.units ? ` · ${row.units} u` : ""}
                          {row.existingId ? " · update" : ""}
                        </Text>
                        <ChevronRight size={13} color={t.inkFaint} />
                      </Pressable>
                    </View>
                    <Text style={[styles.previewValue, { color: t.ink }]}>{formatCompact(toINR(row.current_value, row.currency))}</Text>
                    <Pressable onPress={() => toggleExcluded(row.index)} style={styles.excludeBtn} hitSlop={8}>
                      <X size={16} color={t.inkFaint} />
                    </Pressable>
                  </View>
                ))
              )}

              {skippedRows.length > 0 && (
                <View style={{ gap: 4 }}>
                  <Text style={[styles.fine, { color: t.inkFaint, fontWeight: "600" }]}>
                    {skippedRows.length} skipped row(s)
                  </Text>
                  {skippedRows.slice(0, 20).map((row) => (
                    <View key={row.index} style={styles.rowBetween}>
                      <Text style={[styles.fine, { color: t.inkFaint, flex: 1 }]} numberOfLines={1}>
                        {row.name || "(unnamed)"}
                      </Text>
                      <Text style={[styles.fine, { color: t.inkFaint }]}>{row.skipReason}</Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.footerRow}>
                <GlassButton label="Back" onPress={() => setStep("mapping")} style={{ flex: 1 }} />
                <GlassButton
                  label={importing ? "Importing..." : `Import ${importableRows.length}`}
                  variant="primary"
                  loading={importing}
                  disabled={importing || importableRows.length === 0}
                  onPress={handleImport}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          )}

          {step === "done" && (
            <View style={{ alignItems: "center", paddingVertical: 32, gap: 8 }}>
              <CheckCircle size={56} color="#10b981" />
              <Text style={[styles.title, { color: t.ink }]}>Import Complete!</Text>
              <Text style={[styles.muted, { color: t.inkMuted }]}>{[importedCount && `${importedCount} added`, updatedCount && `${updatedCount} updated`].filter(Boolean).join(", ") || "Nothing was imported"}</Text>
            </View>
          )}
        </ScrollView>
      </View>

      <OptionPicker
        visible={headerPicker !== null}
        title="Map column to"
        options={FIELD_OPTIONS.map((f) => ({ value: f, label: IMPORT_FIELD_LABELS[f] }))}
        onSelect={(v) => headerPicker && setFieldForHeader(headerPicker, v as ImportField)}
        onClose={() => setHeaderPicker(null)}
      />
      <OptionPicker
        visible={classPicker !== null}
        title="Asset class"
        options={ASSET_CLASSES.map((c) => ({ value: c.id, label: c.label }))}
        onSelect={(v) =>
          classPicker !== null && setRowClass((prev) => ({ ...prev, [classPicker]: v as AssetClassId }))
        }
        onClose={() => setClassPicker(null)}
      />
      <OptionPicker
        visible={currencyPicker}
        title="Currency"
        options={CURRENCIES.map((c) => ({ value: c, label: c }))}
        onSelect={(v) => setCurrency(v)}
        onClose={() => setCurrencyPicker(false)}
      />
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    overflow: "hidden",
  },
  handleWrap: { alignItems: "center", paddingTop: 8 },
  handle: { width: 36, height: 4, borderRadius: 2, opacity: 0.5 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 18, fontWeight: "700" },
  closeBtn: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  body: { padding: 20 },
  muted: { fontSize: 14, lineHeight: 20 },
  fine: { fontSize: 12, lineHeight: 17 },
  warn: { fontSize: 12, color: "#b45309", lineHeight: 17 },
  dropzone: {
    height: 150,
    borderRadius: 18,
    borderWidth: 2,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  dropTitle: { fontSize: 14, fontWeight: "600" },
  dropHint: { fontSize: 12 },
  errorBox: { flexDirection: "row", gap: 8, alignItems: "flex-start", padding: 12, borderRadius: 12 },
  errorText: { flex: 1, fontSize: 13, color: "#b91c1c", lineHeight: 18 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  mapRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  mapHeader: { fontSize: 14, fontWeight: "600" },
  mapSample: { fontSize: 12, marginTop: 2 },
  mapField: { flexDirection: "row", alignItems: "center", gap: 2 },
  mapFieldText: { fontSize: 13, fontWeight: "600" },
  previewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  classChip: { flexDirection: "row", alignItems: "center", gap: 2, marginTop: 4, alignSelf: "flex-start" },
  classChipText: { fontSize: 12, maxWidth: 160 },
  previewValue: { fontSize: 14, fontWeight: "700" },
  excludeBtn: { padding: 4 },
  ccyPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  footerRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  pickerBackdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.5)" },
  pickerWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  pickerCard: { width: "100%", maxWidth: 360, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, padding: 16 },
  pickerTitle: { fontSize: 15, fontWeight: "700", marginBottom: 8 },
  pickerRow: { paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
  pickerRowText: { fontSize: 15 },
})
