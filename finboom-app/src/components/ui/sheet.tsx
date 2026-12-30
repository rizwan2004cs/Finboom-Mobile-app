// A bottom sheet for lists and pickers. Forms with a submit button use FormSheet.

import type { ReactNode } from "react"
import { ScrollView } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { BottomSheet } from "@/components/ui/bottom-sheet"

export function Sheet({ children, ...rest }: {
  visible: boolean
  onClose: () => void
  title: string
  actions?: ReactNode
  children: ReactNode
}) {
  const insets = useSafeAreaInsets()
  return (
    <BottomSheet {...rest}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: insets.bottom + 12 }}>
        {children}
      </ScrollView>
    </BottomSheet>
  )
}
