// Write a post: draft it from a topic with AI or by hand, edit, then publish. Like the website's /blog/new.

import { useState } from "react"
import { Alert, Image, StyleSheet } from "react-native"
import { useRouter } from "expo-router"
import { useQueryClient } from "@tanstack/react-query"
import { Lock } from "lucide-react-native"
import { Screen } from "@/components/screen"
import { useToast } from "@/components/toast"
import { EmptyState } from "@/components/ui/empty-state"
import { ChipGrid, Field, TextField } from "@/components/ui/field"
import { GlassButton } from "@/components/ui/glass-button"
import { RADIUS } from "@/theme"
import { useBlogAdmin } from "@/hooks/use-blog-admin"
import { BLOG_CATEGORY_LABELS } from "@/lib/blog/posts"
import { markdownToPortableText, slugify } from "@/lib/blog/markdown-to-portable-text"
import { goBack } from "@/lib/go-back"

interface Draft {
  title: string
  category: string
  excerpt: string
  content: string
  heroImageUrl?: string
  heroImageAlt?: string
  metaTitle?: string
  metaDescription?: string
  keywords?: string[]
}
const EMPTY: Draft = { title: "", category: "guides", excerpt: "", content: "" }
const CATEGORIES = Object.entries(BLOG_CATEGORY_LABELS).map(([id, label]) => ({ id, label }))

export default function NewPostScreen() {
  const router = useRouter()
  const toast = useToast()
  const qc = useQueryClient()
  const { isAdmin, call } = useBlogAdmin()
  const [topic, setTopic] = useState("")
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [busy, setBusy] = useState<"generate" | "publish" | null>(null)
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))

  if (!isAdmin) {
    return (
      <Screen title="Write a Post" onBack={goBack}>
        <EmptyState icon={Lock} title="Admins only" subtitle="This account can't write posts." />
      </Screen>
    )
  }

  const run = async (name: "generate" | "publish", job: () => Promise<void>) => {
    setBusy(name)
    try {
      await job()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong. Try again.")
    } finally {
      setBusy(null)
    }
  }
  const generate = () =>
    run("generate", async () => {
      const d = await call<Partial<Draft>>("/api/blog/generate", "POST", { topic: topic.trim() })
      setDraft({ ...EMPTY, ...d, title: d.title ?? "", category: d.category || "guides", excerpt: d.excerpt ?? "", content: d.content ?? "" })
    })
  const publish = () =>
    Alert.alert("Publish this post?", "It goes live on the website for everyone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Publish",
        onPress: () => run("publish", async () => {
          const slug = slugify(draft.title)
          await call("/api/blog/publish", "POST", {
            post: {
              _type: "post",
              title: draft.title.trim(),
              slug: { _type: "slug", current: slug },
              category: draft.category,
              excerpt: draft.excerpt.trim(),
              ...(draft.metaTitle && { metaTitle: draft.metaTitle }),
              ...(draft.metaDescription && { metaDescription: draft.metaDescription }),
              ...(draft.keywords?.length && { keywords: draft.keywords }),
              ...(draft.heroImageUrl && { heroImageUrl: draft.heroImageUrl, heroImageAlt: draft.heroImageAlt ?? "" }),
              publishedAt: new Date().toISOString(),
              body: markdownToPortableText(draft.content),
            },
          })
          toast.success("Post published")
          qc.invalidateQueries({ queryKey: ["blog-posts"] })
          setDraft(EMPTY)
          setTopic("")
          router.navigate(`/blog/${slug}` as never)
        }),
      },
    ])

  return (
    <Screen title="Write a Post" subtitle="Draft with AI or write your own" onBack={goBack}>
      <Field label="Topic">
        <TextField value={topic} onChangeText={setTopic} placeholder="e.g. Best ELSS funds for tax saving" />
      </Field>
      <GlassButton label={busy === "generate" ? "Writing..." : "Draft with AI"} fullWidth loading={busy === "generate"} disabled={!!busy || !topic.trim()} onPress={generate} />
      {draft.heroImageUrl ? <Image source={{ uri: draft.heroImageUrl }} accessibilityLabel={draft.heroImageAlt} style={styles.hero} /> : null}
      <Field label="Title"><TextField value={draft.title} onChangeText={(title) => set({ title })} placeholder="Post title" /></Field>
      <Field label="Category"><ChipGrid options={CATEGORIES} value={draft.category} onChange={(category) => set({ category })} /></Field>
      <Field label="Excerpt"><TextField value={draft.excerpt} onChangeText={(excerpt) => set({ excerpt })} placeholder="One or two sentences" multiline /></Field>
      <Field label="Content" hint="Markdown: ## for a heading, - for a list, **bold**"><TextField value={draft.content} onChangeText={(content) => set({ content })} placeholder="Write here..." multiline /></Field>
      <GlassButton label="Publish" variant="primary" fullWidth loading={busy === "publish"} disabled={!!busy || !draft.title.trim() || !draft.content.trim()} onPress={publish} />
    </Screen>
  )
}

const styles = StyleSheet.create({ hero: { width: "100%", aspectRatio: 16 / 9, borderRadius: RADIUS.card } })
