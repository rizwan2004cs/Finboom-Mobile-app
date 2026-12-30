// Profiles — switch between personal/family/business views or add a new one.

import { useState } from "react"
import { View, StyleSheet } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useRouter } from "expo-router"
import { Check, Plus, Users } from "lucide-react-native"
import { Screen } from "@/components/screen"
import { GlassCard } from "@/components/ui/glass-card"
import { GlassButton } from "@/components/ui/glass-button"
import { EmptyState } from "@/components/ui/empty-state"
import { useTheme } from "@/theme"
import { useUser } from "@/hooks/use-auth"
import { useProfile } from "@/hooks/use-profile"
import { useToast } from "@/components/toast"
import { insertRow } from "@/lib/offline"
import type { Profile } from "@/lib/types"

export default function ProfilesScreen() {
  const t = useTheme()
  const router = useRouter()
  const { user } = useUser()
  const { profiles, activeProfile, switchProfile, reloadProfiles } = useProfile()
  const toast = useToast()
  const [adding, setAdding] = useState(false)

  const addProfile = async () => {
    if (!user) return
    setAdding(true)
    const { error } = await insertRow<Profile>("profiles", {
      user_id: user.id,
      name: `Profile ${profiles.length + 1}`,
      type: "personal",
      is_default: false,
    })
    setAdding(false)
    if (error) {
      toast.error("Couldn't add profile")
    } else {
      toast.success("Profile added")
      await reloadProfiles()
    }
  }

  return (
    <Screen title="Profiles" onBack={() => router.back()}>
      {profiles.length === 0 ? (
        <EmptyState icon={Users} title="No profiles" subtitle="Profiles let you separate personal, family, and business finances." />
      ) : (
        profiles.map((p) => {
          const active = p.id === activeProfile?.id
          return (
            <Pressable key={p.id} onPress={() => switchProfile(p.id)}>
              <GlassCard padding={16} elevated={active}>
                <View style={styles.row}>
                  <View style={styles.rowLeft}>
                    <Text style={[styles.name, { color: t.ink }]}>{p.name}</Text>
                    <Text style={[styles.meta, { color: t.inkMuted }]}>{p.type}</Text>
                  </View>
                  {active && <Check size={20} color={t.positive} strokeWidth={2.5} />}
                </View>
              </GlassCard>
            </Pressable>
          )
        })
      )}

      <GlassButton
        label="Add profile"
        icon={<Plus size={18} color={t.canvas} />}
        variant="primary"
        fullWidth
        loading={adding}
        onPress={addProfile}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  rowLeft: { flex: 1, gap: 2 },
  name: { fontSize: 15, fontWeight: "600" },
  meta: { fontSize: 12, textTransform: "capitalize" },
})
