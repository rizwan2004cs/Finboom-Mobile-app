// Keeps its content above the on-screen keyboard. On edge-to-edge Android the stock component leaves a
// gap behind after the keyboard closes, so it only adds space while the keyboard is actually up.

import type { ReactNode } from "react"
import { KeyboardAvoidingView, Platform, type ViewProps } from "react-native"
import { useKeyboardOpen } from "@/hooks/use-keyboard-open"

export function KeyboardAvoider({ children, ...props }: ViewProps & { children: ReactNode }) {
  const open = useKeyboardOpen()
  return (
    <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === "ios" || open} {...props}>
      {children}
    </KeyboardAvoidingView>
  )
}
