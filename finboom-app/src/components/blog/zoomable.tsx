// Tap a diagram or photo to open it full screen, then pinch, drag or double-tap to zoom, as on the website.
// The viewer is a locked-down web view because it redraws diagrams sharply at every zoom level.

import { useMemo, useState, type ReactNode } from "react"
import { Modal, StyleSheet, View } from "react-native"
import { Maximize2, X } from "lucide-react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { WebView } from "react-native-webview"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { RADIUS, useTheme } from "@/theme"

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")

export function Zoomable({ svg, uri, label, children }: {
  /** A drawn diagram, or... */
  svg?: string
  /** ...a photo's https address. */
  uri?: string
  label: string
  children: ReactNode
}) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const [open, setOpen] = useState(false)
  const ready = !!(svg || uri)
  const html = useMemo(() => {
    if (!open) return ""
    const content = svg ?? `<img src="${escape(uri ?? "")}" alt="${escape(label)}">`
    return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=6,user-scalable=yes">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https: data:">
<style>html,body{margin:0;height:100%;background:${t.canvas}}#w{min-height:100%;display:flex;align-items:center;box-sizing:border-box;padding:12px}
#c{width:100%;margin:auto;flex:none}#c svg,#c img{display:block;width:100%!important;max-width:none!important;height:auto!important}</style></head>
<body><div id="w"><div id="c">${content}</div></div><script>
let last=0,big=false;const c=document.getElementById("c"),s=document.scrollingElement;
document.addEventListener("touchend",(e)=>{if(e.touches.length||e.changedTouches.length!==1)return;const now=Date.now();
if(now-last<300){last=0;const p=e.changedTouches[0],r=c.getBoundingClientRect(),fx=(p.clientX-r.left)/r.width,fy=(p.clientY-r.top)/r.height;
big=!big;c.style.width=big?"280%":"100%";const n=c.getBoundingClientRect();s.scrollLeft+=n.left+fx*n.width-innerWidth/2;s.scrollTop+=n.top+fy*n.height-innerHeight/2}else last=now});
</script></body></html>`
  }, [open, svg, uri, label, t.canvas])

  return (
    <>
      <Pressable onPress={() => setOpen(true)} disabled={!ready} accessibilityRole="imagebutton" accessibilityLabel={`${label}. Open full screen`}>
        <View pointerEvents="none">{children}</View>
        {ready && (
          <View pointerEvents="none" style={[styles.badge, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Maximize2 size={13} color={t.inkMuted} strokeWidth={1.8} />
          </View>
        )}
      </Pressable>
      <Modal visible={open} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => setOpen(false)}>
        <View style={[styles.viewer, { backgroundColor: t.canvas, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          <View style={styles.bar}>
            <Text style={[styles.hint, { color: t.inkFaint }]}>Pinch or double-tap to zoom</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={8} style={[styles.close, { backgroundColor: t.sunken }]} accessibilityRole="button" accessibilityLabel="Close">
              <X size={20} color={t.ink} />
            </Pressable>
          </View>
          <WebView
            source={{ html }}
            originWhitelist={["about:blank"]}
            onShouldStartLoadWithRequest={(r) => r.url === "about:blank" || r.url.startsWith("data:")}
            setSupportMultipleWindows={false}
            allowFileAccess={false}
            setBuiltInZoomControls
            setDisplayZoomControls={false}
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            style={{ backgroundColor: t.canvas }}
          />
        </View>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  badge: { position: "absolute", right: 8, bottom: 22, width: 28, height: 28, borderRadius: RADIUS.control, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  viewer: { flex: 1 },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 8 },
  hint: { fontSize: 13 },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
})
