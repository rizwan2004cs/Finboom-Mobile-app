// An article, laid out like the website's reader, with Share and a "Keep Reading" list.

import { ActivityIndicator, Image, Share, StyleSheet, View } from "react-native"
import { useLocalSearchParams, useRouter } from "expo-router"
import { ChevronLeft, FileQuestion, Share2, WifiOff } from "lucide-react-native"
import { Screen } from "@/components/screen"
import { PostBody } from "@/components/blog/post-body"
import { PostListCard } from "@/components/blog/post-card"
import { EmptyState } from "@/components/ui/empty-state"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { RADIUS, useTheme } from "@/theme"
import { BLOG_CATEGORY_LABELS, imageUrl, postDate, readingMinutes, SITE, usePost } from "@/lib/blog/posts"

export default function BlogPostScreen() {
  const t = useTheme()
  const router = useRouter()
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const { data: post, isLoading, isError } = usePost(slug)
  const cover = imageUrl(post?.image, 1200, 675)

  return (
    <Screen key={slug} title="Blog" hideHeading>
      <View style={styles.bar}>
        <Pressable onPress={() => router.navigate("/blog" as never)} hitSlop={10} style={styles.barBtn} accessibilityRole="button">
          <ChevronLeft size={18} color={t.inkMuted} />
          <Text style={[styles.barText, { color: t.inkMuted }]}>Blog</Text>
        </Pressable>
        {post && (
          <Pressable
            onPress={() => Share.share({ title: post.title, message: `${post.title}\n${SITE}/blog/${post.slug}` }).catch(() => {})}
            hitSlop={10}
            style={styles.barBtn}
            accessibilityRole="button"
          >
            <Share2 size={16} color={t.inkMuted} />
            <Text style={[styles.barText, { color: t.inkMuted }]}>Share</Text>
          </Pressable>
        )}
      </View>
      {isLoading ? (
        <ActivityIndicator color={t.inkMuted} style={styles.loading} />
      ) : isError ? (
        <EmptyState icon={WifiOff} title="Couldn't load this article" subtitle="Check your connection and open it again." />
      ) : !post ? (
        <EmptyState icon={FileQuestion} title="Article not found" subtitle="It may have been moved or removed." />
      ) : (
        <>
          <View style={styles.head}>
            <Text mono style={[styles.meta, { color: t.inkFaint }]}>
              {[post.category && (BLOG_CATEGORY_LABELS[post.category] ?? post.category), postDate(post.publishedAt, "long"), `${readingMinutes(post.body ?? [])} min read`].filter(Boolean).join(" · ")}
            </Text>
            <Text style={[styles.title, { color: t.ink }]} accessibilityRole="header">{post.title}</Text>
            {post.excerpt ? <Text style={[styles.excerpt, { color: t.inkMuted }]}>{post.excerpt}</Text> : null}
          </View>
          {cover && <Image source={{ uri: cover }} style={[styles.cover, { backgroundColor: t.sunken }]} />}
          <PostBody body={post.body ?? []} />
          {post.related?.length > 0 && (
            <View style={[styles.related, { borderTopColor: t.border }]}>
              <Text style={[styles.relatedTitle, { color: t.ink }]}>Keep Reading</Text>
              {post.related.map((r) => <PostListCard key={r.id} post={r} compact />)}
            </View>
          )}
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  barBtn: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 36 },
  barText: { fontSize: 14, fontWeight: "500" },
  loading: { marginTop: 80 },
  head: { gap: 10 },
  meta: { fontSize: 11, lineHeight: 16 },
  title: { fontSize: 27, fontWeight: "700", lineHeight: 33, letterSpacing: -0.6 },
  excerpt: { fontSize: 16, lineHeight: 24 },
  cover: { width: "100%", aspectRatio: 16 / 9, borderRadius: RADIUS.card },
  related: { borderTopWidth: 1, paddingTop: 20, marginTop: 12, gap: 10 },
  relatedTitle: { fontSize: 18, fontWeight: "700" },
})
