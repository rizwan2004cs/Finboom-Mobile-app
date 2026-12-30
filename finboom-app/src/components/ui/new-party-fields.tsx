// "Add a party" inline inside another form: name, phone and notes, then Add Party / Cancel.

import { useState } from "react"
import { StyleSheet, View } from "react-native"
import { useQueryClient } from "@tanstack/react-query"
import { GlassButton } from "@/components/ui/glass-button"
import { TextField } from "@/components/ui/field"
import { Text } from "@/components/ui/text"
import { insertRow } from "@/lib/offline"
import { RADIUS, useTheme } from "@/theme"
import type { Party } from "@/lib/types"

export function NewPartyFields({ userId, onAdded }: { userId: string; onAdded: (party: Party) => void }) {
  const t = useTheme()
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [notes, setNotes] = useState("")
  const [saving, setSaving] = useState(false)
  const digits = phone.replace(/\D+/g, "")
  const badPhone = !!phone.trim() && (digits.length < 6 || digits.length > 15)

  if (!open) return <GlassButton label="+ New party" onPress={() => setOpen(true)} />

  const close = () => { setOpen(false); setName(""); setPhone(""); setNotes("") }
  const add = async () => {
    if (!name.trim() || badPhone || saving) return
    setSaving(true)
    const { data, error } = await insertRow<Party>("parties", { user_id: userId, name: name.trim(), phone: digits || null, notes: notes.trim() || null })
    setSaving(false)
    if (error || !data) return
    qc.setQueriesData<Party[]>({ queryKey: ["parties"] }, (old) => (Array.isArray(old) ? [...old, data] : old))
    qc.invalidateQueries({ queryKey: ["parties"] })
    onAdded(data)
    close()
  }
  return (
    <View style={[styles.box, { backgroundColor: t.sunken }]}>
      <TextField value={name} onChangeText={setName} placeholder="Name" autoFocus />
      <TextField value={phone} onChangeText={setPhone} placeholder="Phone (optional)" keyboardType="number-pad" />
      {badPhone && <Text style={[styles.error, { color: t.negative }]}>Enter a phone number with 6 to 15 digits.</Text>}
      <TextField value={notes} onChangeText={setNotes} placeholder="Notes (optional)" />
      <View style={styles.row}>
        <GlassButton label="Cancel" onPress={close} />
        <GlassButton label="Add party" variant="primary" loading={saving} disabled={!name.trim() || badPhone} onPress={add} style={styles.flex} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: 8, padding: 12, borderRadius: RADIUS.control },
  row: { flexDirection: "row", gap: 8 },
  flex: { flex: 1 },
  error: { fontSize: 12 },
})
