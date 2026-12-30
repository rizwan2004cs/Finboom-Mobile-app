// Pressable with the website's press feedback: scale to 0.97 in 120ms (ease-out), back on release.
// Drop-in for React Native's Pressable, so every tappable thing in the app feels the same.

import { useRef, useState } from "react"
import {
  Animated, Easing, Pressable as RNPressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle,
} from "react-native"
import { MOTION } from "@/theme"

const AnimatedPressable = Animated.createAnimatedComponent(RNPressable)
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)

type Props = Omit<PressableProps, "style"> & {
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>)
  /** Scale while pressed. 1 turns the motion off. */
  pressScale?: number
}

export function Pressable({ style, onPressIn, onPressOut, pressScale = 0.97, ...rest }: Props) {
  const scale = useRef(new Animated.Value(1)).current
  const [pressed, setPressed] = useState(false)
  const to = (v: number) =>
    Animated.timing(scale, { toValue: v, duration: MOTION.press, easing: EASE_OUT, useNativeDriver: true }).start()
  const resolved = typeof style === "function" ? style({ pressed }) : style
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e: GestureResponderEvent) => {
        setPressed(true)
        to(pressScale)
        onPressIn?.(e)
      }}
      onPressOut={(e: GestureResponderEvent) => {
        setPressed(false)
        to(1)
        onPressOut?.(e)
      }}
      style={[resolved, { transform: [{ scale }] }]}
    />
  )
}
