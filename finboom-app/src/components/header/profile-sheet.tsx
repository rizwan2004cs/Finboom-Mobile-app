import { StyleSheet, View } from "react-native"
import { Text } from "@/components/ui/text"
import { Pressable } from "@/components/ui/pressable"
import { useRouter } from "expo-router"
import { Check, Users } from "lucide-react-native"
import * as Haptics from "expo-haptics"
import { Sheet } from "@/components/ui/sheet"
import { useTheme } from "@/theme"
import { useProfile } from "@/hooks/use-profile"

export function ProfileSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTheme()
  const router = useRouter()
  const { profiles, activeProfile, switchProfile } = useProfile()
  return (
    <Sheet visible={visible} onClose={onClose} title="Switch profile">
      {profiles.map((p) => {
        const active = p.id === activeProfile?.id
        return (
          <Pressable
            key={p.id}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {})
              switchProfile(p.id)
              onClose()
            }}
            style={[styles.row, active && { backgroundColor: t.glass }]}
          >
            <View style={[styles.avatar, { backgroundColor: t.ink }]}>
              <Text style={[styles.avatarText, { color: t.canvas }]}>{p.name.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.text}>
              <Text style={[styles.name, { color: t.ink }]} numberOfLines={1}>{p.name}</Text>
              <Text style={[styles.meta, { color: t.inkMuted }]}>{p.type.charAt(0).toUpperCase() + p.type.slice(1)}</Text>
            </View>
            {active && <Check size={18} color={t.positive} />}
          </Pressable>
        )
      })}
      <Pressable
        onPress={() => {
          onClose()
          router.push("/profiles" as never)
        }}
        style={styles.row}
      >
        <View style={[styles.avatar, { backgroundColor: t.glass }]}>
          <Users size={16} color={t.ink} />
        </View>
        <Text style={[styles.name, { color: t.ink }]}>Manage profiles</Text>
      </Pressable>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 14 },
  avatar: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 14, fontWeight: "700" },
  text: { flex: 1 },
  name: { fontSize: 15, fontWeight: "600" },
  meta: { fontSize: 12 },
})
