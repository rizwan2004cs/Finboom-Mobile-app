// Blog list: category filter, search, a featured latest post, then pages of cards, like the website.

import { goBack } from "@/lib/go-back"
import { useState } from "react"
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, TextInput, View } from "react-native"
import { useRouter } from "expo-router"
import { BookOpen, Search, SlidersHorizontal, WifiOff } from "lucide-react-native"
import { HeadingButton, Screen } from "@/components/screen"
import { PostListCard } from "@/components/blog/post-card"
import { EmptyState } from "@/components/ui/empty-state"
import { GlassButton } from "@/components/ui/glass-button"
import { Pressable } from "@/components/ui/pressable"
import { Text } from "@/components/ui/text"
import { FONT, RADIUS, useTheme } from "@/theme"
import { useBlogAdmin } from "@/hooks/use-blog-admin"
import { BLOG_CATEGORY_LABELS, usePosts } from "@/lib/blog/posts"

const PER_PAGE = 9

export default function BlogScreen() {
  const t = useTheme()
  const router = useRouter()
  const { isAdmin } = useBlogAdmin()
  const { data: posts = [], isLoading, isError, refetch, isRefetching } = usePosts()
  const [category, setCategory] = useState("")
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)

  const categories = [...new Set(posts.map((p) => p.category).filter((c): c is string => !!c))]
  const q = query.trim().toLowerCase()
  const found = posts.filter((p) => (!category || p.category === category) && (!q || `${p.title} ${p.excerpt ?? ""}`.toLowerCase().includes(q)))
  const pages = Math.max(1, Math.ceil(found.length / PER_PAGE))
  const current = Math.min(page, pages)
  const shown = found.slice((current - 1) * PER_PAGE, current * PER_PAGE)

  return (
    // A new page or category starts at the top.
    <Screen
      key={`${category}-${current}`}
      title="Blog"
      subtitle="Financial tips and guides for India"
      onBack={goBack}
      right={isAdmin ? <HeadingButton Icon={SlidersHorizontal} label="Manage blog" onPress={() => router.navigate("/blog-admin" as never)} /> : undefined}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.inkMuted} />}
    >
      {isLoading ? (
        <ActivityIndicator color={t.inkMuted} style={styles.loading} />
      ) : isError && posts.length === 0 ? (
        <EmptyState icon={WifiOff} title="Couldn't load the blog" subtitle="Check your connection, then pull down to try again." />
      ) : (
        <>
          <View style={[styles.search, { backgroundColor: t.sunken }]}>
            <Search size={16} color={t.inkFaint} />
            <TextInput
              value={query}
              onChangeText={(v) => { setQuery(v); setPage(1) }}
              placeholder="Search posts..."
              placeholderTextColor={t.inkFaint}
              style={[styles.input, { color: t.ink }]}
              returnKeyType="search"
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.tabs, { borderBottomColor: t.border }]} contentContainerStyle={styles.tabRow}>
            {["", ...categories].map((c) => {
              const active = c === category
              return (
                <Pressable
                  key={c || "all"}
                  onPress={() => { setCategory(c); setPage(1) }}
                  style={[styles.tab, { borderBottomColor: active ? t.ink : "transparent" }]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.tabText, { color: active ? t.ink : t.inkFaint }]}>{c ? BLOG_CATEGORY_LABELS[c] ?? c : "All"}</Text>
                </Pressable>
              )
            })}
          </ScrollView>
          {shown.length === 0 ? (
            <EmptyState icon={BookOpen} title="No posts found" subtitle="Try another search or category." />
          ) : (
            shown.map((p, i) => <PostListCard key={p.id} post={p} featured={i === 0 && current === 1 && !category && !q} />)
          )}
          {pages > 1 && (
            <View style={styles.pager}>
              <GlassButton label="Previous" disabled={current === 1} onPress={() => setPage(current - 1)} style={styles.pageBtn} />
              <Text style={[styles.tabText, { color: t.inkFaint }]}>{current} of {pages}</Text>
              <GlassButton label="Next" disabled={current === pages} onPress={() => setPage(current + 1)} style={styles.pageBtn} />
            </View>
          )}
        </>
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  loading: { marginTop: 80 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 46, paddingHorizontal: 14, borderRadius: RADIUS.control },
  input: { flex: 1, fontSize: 14, fontFamily: FONT.regular, paddingVertical: 0 },
  tabs: { marginHorizontal: -16, borderBottomWidth: 1, flexGrow: 0 },
  tabRow: { paddingHorizontal: 16, gap: 20 },
  tab: { minHeight: 44, justifyContent: "center", borderBottomWidth: 2 },
  tabText: { fontSize: 14, fontWeight: "500" },
  pager: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  pageBtn: { flex: 1 },
})
