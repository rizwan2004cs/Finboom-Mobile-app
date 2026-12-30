// A Mermaid diagram, drawn by the same library version the website uses inside a locked-down web view:
// it can load that one script and nothing else, and cannot navigate anywhere.

import { useMemo, useState } from "react"
import { StyleSheet, View } from "react-native"
import { WebView } from "react-native-webview"
import { Zoomable } from "@/components/blog/zoomable"
import { RADIUS, useTheme } from "@/theme"

const SCRIPT = "https://cdn.jsdelivr.net/npm/mermaid@11.16.0/dist/mermaid.min.js"

export function Diagram({ code }: { code: string }) {
  const t = useTheme()
  const dark = t.scheme === "dark"
  const [height, setHeight] = useState(180)
  const [svg, setSvg] = useState<string>()
  const [failed, setFailed] = useState(false)
  const html = useMemo(() => {
    const vars = dark
      ? { background: "#14171B", primaryColor: "#2A3540", primaryBorderColor: "#636366", primaryTextColor: "#E8EDF2", lineColor: "#8A939C", textColor: "#E8EDF2", mainBkg: "#2A3540", nodeBorder: "#636366" }
      : {}
    const config = { startOnLoad: false, suppressErrorRendering: true, securityLevel: "strict", theme: dark ? "base" : "neutral", themeVariables: vars, fontFamily: "sans-serif" }
    const safe = JSON.stringify(code).replace(/</g, "\\u003c")
    return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://cdn.jsdelivr.net/npm/mermaid@11.16.0/; style-src 'unsafe-inline'; img-src data:">
<style>body{margin:0;padding:12px;box-sizing:border-box;background:transparent}svg{display:block;margin:auto;max-width:100%!important;height:auto}</style></head>
<body><div id="d"></div><script src="${SCRIPT}"></script><script>
const send=(m)=>window.ReactNativeWebView.postMessage(JSON.stringify(m));
(async()=>{try{mermaid.initialize(${JSON.stringify(config)});const r=await mermaid.render("g",${safe});document.getElementById("d").innerHTML=r.svg;
requestAnimationFrame(()=>send({h:document.getElementById("d").offsetHeight+24,svg:r.svg}))}catch(e){send({err:1})}})()
</script></body></html>`
  }, [code, dark])

  if (failed) return null
  return (
    <Zoomable svg={svg} label="Diagram">
    <View style={[styles.box, { height, borderColor: t.border, backgroundColor: t.surface }]}>
      <WebView
        source={{ html }}
        originWhitelist={["about:blank"]}
        onShouldStartLoadWithRequest={(r) => r.url === "about:blank" || r.url.startsWith("data:")}
        setSupportMultipleWindows={false}
        allowFileAccess={false}
        scrollEnabled={false}
        nestedScrollEnabled={false}
        style={styles.web}
        onError={() => setFailed(true)}
        onMessage={(e) => {
          try {
            const m = JSON.parse(e.nativeEvent.data) as { h?: number; err?: number; svg?: string }
            if (m.err) setFailed(true)
            else if (m.h) {
              setHeight(Math.min(900, Math.max(80, m.h)))
              setSvg(m.svg)
            }
          } catch {
            // not our message
          }
        }}
      />
    </View>
    </Zoomable>
  )
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: RADIUS.card, overflow: "hidden", marginVertical: 14 },
  web: { backgroundColor: "transparent" },
})
