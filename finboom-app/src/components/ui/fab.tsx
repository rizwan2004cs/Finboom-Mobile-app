// Floating action button (bottom-right) used by list screens to open the add
// form. Sits above the floating tab bar.

import { StyleSheet } from "react-native"
import { Pressable } from "@/components/ui/pressable"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import * as Haptics from "expo-haptics"
import { Plus } from "lucide-react-native"
import { useTheme } from "@/theme"

export function Fab({ onPress }: { onPress: () => void }) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {})
        onPress()
      }}
      style={[styles.fab, { backgroundColor: t.ink, bottom: insets.bottom + 92 }]}
    >
      <Plus size={26} color={t.canvas} strokeWidth={2.4} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
})
