// Renders an article's blocks natively, in the website's reading style (Source Serif, 17/29).

import { useState } from "react"
import { Image, ScrollView, StyleSheet, Text as RNText, View } from "react-native"
import { router } from "expo-router"
import * as WebBrowser from "expo-web-browser"
import { CircleCheck } from "lucide-react-native"
import { FONT, RADIUS, useTheme } from "@/theme"
import { Text } from "@/components/ui/text"
import { Zoomable } from "@/components/blog/zoomable"
import { Diagram } from "@/components/blog/diagram"
import { imageUrl, SITE, type Block } from "@/lib/blog/posts"

const SERIF = "SourceSerif4_400Regular"
const SERIF_BOLD = "SourceSerif4_600SemiBold"

function openLink(href: string) {
  const url = href.startsWith("/") ? SITE + href : href
  const own = url.match(/^https:\/\/(?:finboom\.mohammad-rizwan\.(?:com|tech)|finboom-cyan\.vercel\.app)\/blog\/([\w-]+)\/?$/)
  if (own) router.navigate(`/blog/${own[1]}` as never)
  else if (/^https?:\/\//.test(url)) WebBrowser.openBrowserAsync(url).catch(() => {})
}

/** A block's text with bold, code and links. */
function Inline({ block, strip }: { block: Block; strip?: RegExp }) {
  const t = useTheme()
  return (
    <>
      {(block.children ?? []).map((s, i) => {
        const marks = s.marks ?? []
        const text = strip ? (s.text ?? "").replace(strip, "") : s.text
        const href = block.markDefs?.find((d) => marks.includes(d._key) && d.href)?.href
        return (
          <RNText
            key={s._key ?? i}
            onPress={href ? () => openLink(href) : undefined}
            style={[
              marks.includes("strong") && { fontFamily: SERIF_BOLD, color: t.ink },
              marks.includes("code") && { fontFamily: FONT.mono, fontSize: 14, color: t.ink, backgroundColor: t.wash },
              href ? { color: t.accent, textDecorationLine: "underline" } : null,
            ]}
          >
            {text}
          </RNText>
        )
      })}
    </>
  )
}

/** Stock photos in older posts can be dead links: show nothing rather than a broken frame. */
function Photo({ uri, alt }: { uri: string; alt?: string }) {
  const [ratio, setRatio] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    <Zoomable uri={ratio ? uri : undefined} label={alt || "Photo"}>
      <Image
        source={{ uri }}
        accessibilityLabel={alt}
        style={[styles.photo, { aspectRatio: ratio ?? 16 / 9, opacity: ratio ? 1 : 0 }]}
        onLoad={(e) => { const s = e.nativeEvent.source; setRatio(s?.width && s?.height ? s.width / s.height : 16 / 9) }}
        onError={() => setFailed(true)}
      />
    </Zoomable>
  )
}

function Table({ rows }: { rows: NonNullable<Block["rows"]> }) {
  const t = useTheme()
  const cols = Math.max(...rows.map((r) => r.cells?.length ?? 0), 1)
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.table, { borderColor: t.border }]}>
      <View>
        {rows.map((r, i) => (
          <View key={i} style={[styles.tr, i > 0 && { borderTopWidth: 1, borderTopColor: t.border }, r.isHeader && { backgroundColor: t.sunken }]}>
            {(r.cells ?? []).map((c, j) => (
              <Text key={j} style={[styles.td, { width: cols <= 2 ? 172 : 140, color: r.isHeader ? t.ink : t.inkMuted, fontWeight: r.isHeader ? "600" : "400" }]}>{c.text}</Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  )
}

/** The article's main headings, for the section marker. */
export const blockText = (b: Block) => (b.children ?? []).map((c) => c.text ?? "").join("").trim()
export const sectionKey = (b: Block, i: number) => `${b._key ?? ""}-${i}`

export function PostBody({ body, onSection }: { body: Block[]; onSection?: (key: string, y: number) => void }) {
  const t = useTheme()
  const prose = [styles.p, { color: t.inkMuted }]
  let number = 0
  return (
    <View>
      {body.map((b, i) => {
        const key = sectionKey(b, i)
        number = b.listItem === "number" ? number + 1 : 0
        if (b._type === "callout") {
          return b.items?.length ? (
            <View key={key} style={[styles.callout, { backgroundColor: t.sunken, borderColor: t.border }]}>
              <Text mono style={[styles.calloutTitle, { color: t.accent }]}>KEY TAKEAWAYS</Text>
              {b.items.map((x) => (
                <View key={x} style={styles.li}>
                  <CircleCheck size={18} color={t.accent} strokeWidth={1.8} style={styles.check} />
                  <RNText style={[styles.calloutText, { color: t.ink }]}>{x}</RNText>
                </View>
              ))}
            </View>
          ) : null
        }
        if (b._type === "mermaid") return b.code ? <Diagram key={key} code={b.code} /> : null
        if (b._type === "table") return b.rows?.length ? <Table key={key} rows={b.rows} /> : null
        if (b._type === "externalImage") return b.url?.startsWith("https://") ? <Photo key={key} uri={b.url} alt={b.alt} /> : null
        if (b._type === "image") {
          const uri = imageUrl(b.asset?._ref, 1200, 675)
          return uri ? <Photo key={key} uri={uri} alt={b.alt} /> : null
        }
        if (b._type !== "block") return null
        if (b.listItem) {
          const ticked = b.children?.some((c) => c.text?.includes("✅"))
          return (
            <View key={key} style={[styles.li, styles.liGap]}>
              {ticked ? <CircleCheck size={18} color={t.accent} strokeWidth={1.8} style={styles.check} />
                : b.listItem === "number" ? <RNText style={[styles.p, styles.num, { color: t.inkFaint }]}>{number}.</RNText>
                : <View style={[styles.bullet, { backgroundColor: t.inkFaint }]} />}
              <RNText style={[prose, styles.liText]}><Inline block={b} strip={ticked ? /\s*✅\s*/g : undefined} /></RNText>
            </View>
          )
        }
        const text = (b.children ?? []).map((c) => c.text ?? "").join("")
        if (!text.trim()) return null
        if (b.style === "h2") return <View key={key} onLayout={(e) => onSection?.(key, e.nativeEvent.layout.y)} style={[styles.h2Wrap, { borderTopColor: t.border }]}><Text style={[styles.h2, { color: t.ink }]} accessibilityRole="header">{text}</Text></View>
        if (b.style === "h3") return <Text key={key} style={[styles.h3, { color: t.ink }]} accessibilityRole="header">{text}</Text>
        if (b.style === "blockquote") return <View key={key} style={[styles.quote, { borderColor: t.border }]}><Text style={[styles.quoteText, { color: t.ink }]}>{text}</Text></View>
        return <RNText key={key} style={[prose, styles.pGap]}><Inline block={b} /></RNText>
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  p: { fontFamily: SERIF, fontSize: 17, lineHeight: 29 },
  pGap: { marginBottom: 16 },
  h2Wrap: { borderTopWidth: 1, marginTop: 28, paddingTop: 22, marginBottom: 12 },
  h2: { fontSize: 23, fontWeight: "600", lineHeight: 29, letterSpacing: -0.4 },
  h3: { fontSize: 18, fontWeight: "600", lineHeight: 24, marginTop: 20, marginBottom: 8 },
  quote: { borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 20, marginVertical: 20 },
  quoteText: { fontSize: 20, lineHeight: 28, letterSpacing: -0.2 },
  li: { flexDirection: "row", gap: 10 },
  liGap: { marginBottom: 10 },
  liText: { flex: 1 },
  num: { minWidth: 20 },
  bullet: { width: 5, height: 5, borderRadius: 3, marginTop: 13 },
  check: { marginTop: 3 },
  callout: { borderWidth: 1, borderRadius: RADIUS.card, padding: 18, gap: 10, marginVertical: 16 },
  calloutTitle: { fontSize: 11, letterSpacing: 0.9 },
  calloutText: { flex: 1, fontFamily: SERIF, fontSize: 15, lineHeight: 23 },
  photo: { width: "100%", borderRadius: RADIUS.card, marginVertical: 16 },
  table: { borderWidth: 1, borderRadius: RADIUS.card, marginVertical: 14 },
  tr: { flexDirection: "row" },
  td: { fontSize: 13, lineHeight: 19, paddingHorizontal: 12, paddingVertical: 10 },
})
