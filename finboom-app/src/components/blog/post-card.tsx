// A post in the list: cover (or a plain ruled field when it has none), category and date, title, excerpt.

import { Image, StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { RADIUS, useTheme } from "@/theme"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { BLOG_CATEGORY_LABELS, imageUrl, postDate, type PostCard } from "@/lib/blog/posts"

export function PostListCard({ post, featured, compact }: { post: PostCard; featured?: boolean; compact?: boolean }) {
  const t = useTheme()
  const router = useRouter()
  const src = imageUrl(post.image, 900, 506)
  return (
    <Pressable
      onPress={() => router.navigate(`/blog/${post.slug}` as never)}
      pressScale={0.985}
      style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}
      accessibilityRole="link"
      accessibilityLabel={post.title}
    >
      {!compact && src && <Image source={{ uri: src }} style={[styles.cover, { backgroundColor: t.sunken }]} />}
      <View style={styles.body}>
        <Text mono style={[styles.meta, { color: t.inkFaint }]}>
          {[post.category && (BLOG_CATEGORY_LABELS[post.category] ?? post.category), postDate(post.publishedAt)].filter(Boolean).join(" · ").toUpperCase()}
        </Text>
        <Text style={[featured ? styles.featured : styles.title, { color: t.ink }]} numberOfLines={3}>{post.title}</Text>
        {!compact && post.excerpt ? <Text style={[styles.excerpt, { color: t.inkMuted }]} numberOfLines={featured ? 3 : 2}>{post.excerpt}</Text> : null}
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: RADIUS.card, overflow: "hidden" },
  cover: { width: "100%", aspectRatio: 16 / 9 },
  body: { padding: 18, gap: 8 },
  meta: { fontSize: 11, letterSpacing: 0.6 },
  title: { fontSize: 17, fontWeight: "600", lineHeight: 23, letterSpacing: -0.2 },
  featured: { fontSize: 23, fontWeight: "600", lineHeight: 29, letterSpacing: -0.4 },
  excerpt: { fontSize: 14, lineHeight: 20 },
})
