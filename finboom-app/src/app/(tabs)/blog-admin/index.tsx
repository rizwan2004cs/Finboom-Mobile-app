// Blog automation for admins, like the website's /blog/automation: queue status, publish now, queue or skip
// a topic, and trending ideas.

import { useState } from "react"
import { ActivityIndicator, Alert, RefreshControl, StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Lock, PenLine, WifiOff } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { useToast } from "@/components/toast"
import { EmptyState } from "@/components/ui/empty-state"
import { TextField } from "@/components/ui/field"
import { GlassButton } from "@/components/ui/glass-button"
import { GlassCard } from "@/components/ui/glass-card"
import { StatCard, StatRow } from "@/components/ui/item-card"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { useTheme } from "@/theme"
import { useBlogAdmin } from "@/hooks/use-blog-admin"
import { goBack } from "@/lib/go-back"

interface Status {
  queueEnabled: boolean
  nextTopic: { id: string; title: string; source: string } | null
  pendingCount: number
  postedCount: number
  lastAutoPost: { title: string; slug: string; postedAt: string } | null
}
interface IdeaGroup { category: string; label: string; ideas: string[] }

const BASE = "/api/admin/blog-automation"
/** Daily posts are ~24h apart, so more than 36h means a run was missed. Same limit as the website. */
const STALE_HOURS = 36
const capital = (s: string) => s.trim().charAt(0).toUpperCase() + s.trim().slice(1)

export default function BlogAdminScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const qc = useQueryClient()
  const { isAdmin, call } = useBlogAdmin()
  const [topic, setTopic] = useState("")
  const [busy, setBusy] = useState<string | null>(null)
  const [groups, setGroups] = useState<IdeaGroup[] | null>(null)
  const [queued, setQueued] = useState<string[]>([])

  const { data: s, error, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ["blog-admin-status"],
    queryFn: () => call<Status>(`${BASE}/status`),
    enabled: isAdmin,
    retry: 1,
  })

  if (!isAdmin) {
    return (
      <Screen title="Manage Blog" onBack={goBack}>
        <EmptyState icon={Lock} title="Admins only" subtitle="This account can't manage the blog." />
      </Screen>
    )
  }

  const run = async (name: string, job: () => Promise<void>) => {
    if (busy) return
    setBusy(name)
    try {
      await job()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong. Try again.")
    } finally {
      setBusy(null)
    }
  }
  const queue = (title: string, done: () => void) =>
    run(title, async () => {
      await call(`${BASE}/topics`, "POST", { title })
      done()
      toast.success("Topic queued for the next post")
      refetch()
    })
  const publishNow = () =>
    Alert.alert("Publish a post now?", "This writes the next topic, publishes it live and notifies all subscribers.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Publish",
        onPress: () => run("publish", async () => {
          const r = await call<{ skipped?: boolean; title?: string }>(`${BASE}/trigger`, "POST")
          toast.success(r.skipped ? "Nothing to publish right now" : `Published: ${r.title}`)
          qc.invalidateQueries({ queryKey: ["blog-posts"] })
          refetch()
        }),
      },
    ])

  const hours = s?.lastAutoPost ? Math.floor((Date.now() - Date.parse(s.lastAutoPost.postedAt)) / 3_600_000) : null
  const card = (title: string, note: string | null, children: React.ReactNode) => (
    <GlassCard padding={16}>
      <Text style={[styles.title, { color: t.ink }]}>{title}</Text>
      {note && <Text style={[styles.note, { color: t.inkFaint }]}>{note}</Text>}
      <View style={styles.body}>{children}</View>
    </GlassCard>
  )

  return (
    <Screen
      title="Manage Blog"
      subtitle="Daily posts, topics and drafts"
      onBack={goBack}
      right={<HeadingButton Icon={PenLine} label="Write a post" primary onPress={() => router.navigate("/blog-admin/new" as never)} />}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.inkMuted} />}
    >
      {isLoading && <ActivityIndicator color={t.inkMuted} style={styles.loading} />}
      {error && <EmptyState icon={WifiOff} title="Couldn't load the queue" subtitle={error.message} />}
      {s && (
        <>
          {s.queueEnabled && (hours === null || hours > STALE_HOURS) && (
            <View style={[styles.alert, { borderColor: t.negative }]}>
              <Text style={[styles.text, { color: t.ink }]}>
                {hours === null ? "No automatic post yet." : `No new post for ${hours} hours.`} The daily run probably failed. Publish one below, or check the cron logs in Vercel.
              </Text>
            </View>
          )}
          <StatRow>
            <StatCard label="Queue" value={s.queueEnabled ? "On" : "Off"} />
            <StatCard label="Pending" value={String(s.pendingCount)} />
            <StatCard label="Posted" value={String(s.postedCount)} />
          </StatRow>
          {card("Next Topic", null, s.nextTopic ? (
            <>
              <Text style={[styles.text, { color: t.ink }]}>{s.nextTopic.title}</Text>
              <GlassButton
                label="Skip this topic"
                loading={busy === "skip"}
                disabled={!!busy}
                onPress={() => run("skip", async () => { await call(`${BASE}/topics`, "PATCH", { id: s.nextTopic!.id }); refetch() })}
              />
            </>
          ) : <Text style={[styles.text, { color: t.inkFaint }]}>No pending topics.</Text>)}
          {card("Publish Now", "Writes the next topic, publishes it and notifies subscribers. Takes a minute or more.", (
            <GlassButton label="Generate post now" variant="primary" fullWidth loading={busy === "publish"} disabled={!!busy} onPress={publishNow} />
          ))}
          {card("Queue a Topic", "Your topic goes to the front of the queue.", (
            <>
              <TextField value={topic} onChangeText={setTopic} placeholder="e.g. How to ladder fixed deposits" />
              <GlassButton label="Add topic" fullWidth loading={!!busy && busy === topic.trim()} disabled={!!busy || !topic.trim() || topic.trim().length > 200} onPress={() => queue(topic.trim(), () => setTopic(""))} />
            </>
          ))}
          {card("Trending Ideas", "This month's seasonal topics and what people in India are searching for.", (
            <>
              <GlassButton
                label={groups ? "Refresh ideas" : "Suggest trending topics"}
                fullWidth
                loading={busy === "ideas"}
                disabled={!!busy}
                onPress={() => run("ideas", async () => setGroups((await call<{ groups: IdeaGroup[] }>(`${BASE}/suggestions`)).groups))}
              />
              {groups?.map((g) => (
                <View key={g.category}>
                  <Text mono style={[styles.group, { color: t.inkFaint }]}>{g.label.toUpperCase()}</Text>
                  {g.ideas.map((idea) => {
                    const done = queued.includes(idea)
                    return (
                      <View key={idea} style={[styles.idea, { borderTopColor: t.border }]}>
                        <Text style={[styles.text, styles.flex, { color: t.ink }]}>{capital(idea)}</Text>
                        <Pressable disabled={done || !!busy} onPress={() => queue(capital(idea), () => setQueued((q) => [...q, idea]))} hitSlop={10} accessibilityRole="button">
                          <Text style={[styles.link, { color: done ? t.inkFaint : t.accent }]}>{done ? "Queued" : "Queue"}</Text>
                        </Pressable>
                      </View>
                    )
                  })}
                </View>
              ))}
            </>
          ))}
          {s.lastAutoPost && card("Last Automatic Post", new Date(s.lastAutoPost.postedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }), (
            <Pressable onPress={() => router.navigate(`/blog/${s.lastAutoPost!.slug}` as never)} accessibilityRole="link">
              <Text style={[styles.text, { color: t.accent }]}>{s.lastAutoPost.title}</Text>
            </Pressable>
          ))}
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { marginTop: 60 },
  alert: { borderWidth: 1, borderRadius: 10, padding: 14 },
  title: { fontSize: 15, fontWeight: "600" },
  note: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  body: { gap: 12, marginTop: 10 },
  text: { fontSize: 14, lineHeight: 20 },
  group: { fontSize: 10, letterSpacing: 0.6, marginBottom: 6, marginTop: 4 },
  idea: { flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: 1, paddingVertical: 11 },
  link: { fontSize: 14, fontWeight: "500" },
})
