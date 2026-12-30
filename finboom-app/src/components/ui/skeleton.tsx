// Loading placeholders, like the website's: grey blocks in the shape of what is coming, slowly breathing
// (opacity 1 to 0.55 over 1.6s, no sweep). They stay still when the phone asks for reduced motion.

import { useEffect, type ReactNode } from "react"
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from "react-native"
import Animated, {
  cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming,
} from "react-native-reanimated"
import { RADIUS, useTheme } from "@/theme"

export function Breathe({ delay = 0, style }: { delay?: number; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion()
  const opacity = useSharedValue(1)
  useEffect(() => {
    if (still) return
    opacity.value = withDelay(delay, withRepeat(withTiming(0.55, { duration: 800, easing: Easing.inOut(Easing.ease) }), -1, true))
    return () => cancelAnimation(opacity)
  }, [still, delay, opacity])
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }))
  return <Animated.View style={[style, animated]} />
}

export function Skeleton({ w = "100%", h, r = RADIUS.control }: { w?: DimensionValue; h: number; r?: number }) {
  const t = useTheme()
  return <Breathe style={{ width: w, height: h, borderRadius: r, backgroundColor: t.wash }} />
}

function Card({ children, padding = 16 }: { children: ReactNode; padding?: number }) {
  const t = useTheme()
  return <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border, padding }]}>{children}</View>
}
const times = (n: number, draw: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => draw(i))

const Row = () => (
  <Card>
    <View style={styles.row}>
      <Skeleton w={36} h={36} />
      <View style={styles.lines}><Skeleton w="62%" h={14} /><Skeleton w="40%" h={11} /></View>
      <Skeleton w={72} h={18} />
    </View>
  </Card>
)
const Stats = ({ n }: { n: number }) => (
  <View style={styles.stats}>
    {times(n, (i) => <View key={i} style={styles.flex}><Card padding={14}><Skeleton w="60%" h={10} /><Skeleton w="85%" h={18} /></Card></View>)}
  </View>
)
const Block = ({ h }: { h: number }) => <Card padding={20}><Skeleton w="45%" h={16} /><Skeleton h={h} /></Card>

export type SkeletonKind = "home" | "list" | "stats" | "goals" | "chart" | "health" | "blog" | "article"

/** The placeholder for a whole screen body, below its heading. */
export function ScreenSkeleton({ kind }: { kind: SkeletonKind }) {
  return (
    <View style={styles.stack} accessibilityRole="progressbar" accessibilityLabel="Loading">
      {kind === "home" && (
        <>
          <Card padding={20}><Skeleton w="28%" h={11} /><Skeleton w="62%" h={42} /><Skeleton w="45%" h={13} /></Card>
          {times(3, (i) => <Card key={i} padding={20}><Skeleton w="35%" h={12} /><Skeleton w="48%" h={28} /><Skeleton w="60%" h={12} /></Card>)}
          <Block h={150} />
        </>
      )}
      {kind === "list" && times(5, (i) => <Row key={i} />)}
      {kind === "stats" && <><Stats n={3} />{times(4, (i) => <Row key={i} />)}</>}
      {kind === "goals" && times(3, (i) => (
        <Card key={i} padding={18}>
          <View style={styles.row}><Skeleton w={36} h={36} /><Skeleton w="50%" h={18} /></View>
          <Skeleton h={8} r={4} />
          <View style={styles.between}><Skeleton w={70} h={11} /><Skeleton w={84} h={11} /></View>
        </Card>
      ))}
      {kind === "chart" && <><Block h={170} />{times(3, (i) => <Row key={i} />)}</>}
      {kind === "health" && (
        <>
          <Card padding={20}>
            <View style={styles.row}><Skeleton w={96} h={96} r={48} /><View style={styles.lines}><Skeleton w="70%" h={18} /><Skeleton h={12} /></View></View>
          </Card>
          <Stats n={2} />
          <Block h={90} />
        </>
      )}
      {kind === "blog" && times(3, (i) => <Card key={i} padding={0}><Skeleton h={170} /><View style={styles.caption}><Skeleton w="30%" h={11} /><Skeleton w="90%" h={18} /><Skeleton w="70%" h={12} /></View></Card>)}
      {kind === "article" && (
        <>
          <Skeleton w="25%" h={12} /><Skeleton h={28} /><Skeleton w="70%" h={28} /><Skeleton h={200} r={RADIUS.card} />
          {times(6, (i) => <Skeleton key={i} w={i % 3 === 2 ? "60%" : "100%"} h={14} />)}
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: 14 },
  card: { borderWidth: 1, borderRadius: RADIUS.card, gap: 12, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  lines: { flex: 1, gap: 8 },
  stats: { flexDirection: "row", gap: 10 },
  between: { flexDirection: "row", justifyContent: "space-between" },
  caption: { padding: 16, paddingTop: 4, gap: 10 },
})
