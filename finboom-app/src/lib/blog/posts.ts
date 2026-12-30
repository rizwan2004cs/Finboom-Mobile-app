// The FinBoom blog, read straight from its public content store (the same posts the website shows; no key
// needed). The last copy of the list and of each opened article is kept on the device for offline reading.

import AsyncStorage from "@react-native-async-storage/async-storage"
import { useQuery } from "@tanstack/react-query"

const PROJECT = "ra4szzqu"
const DATASET = "production"
export const SITE = "https://finboom.mohammad-rizwan.com"
const CARD = `"id": _id, title, "slug": slug.current, category, excerpt, "image": mainImage.asset._ref, publishedAt`

export const BLOG_CATEGORY_LABELS: Record<string, string> = {
  guides: "Guides", investing: "Investing", tips: "Financial Tips", taxes: "Taxes",
  retirement: "Retirement", news: "News", market: "Market", product: "Product Updates",
}

export interface PostCard {
  id: string
  title: string
  slug: string
  category?: string
  excerpt?: string
  image?: string
  publishedAt: string
}
export interface Span { _key?: string; text?: string; marks?: string[] }
export interface Block {
  _key?: string
  _type: string
  style?: string
  listItem?: "bullet" | "number"
  children?: Span[]
  markDefs?: { _key: string; _type: string; href?: string }[]
  /** callout */ items?: string[]
  /** externalImage */ url?: string
  alt?: string
  /** image */ asset?: { _ref: string }
  /** mermaid */ code?: string
  /** table */ rows?: { isHeader?: boolean; cells: { text: string }[] }[]
}
export interface Post extends PostCard { body: Block[]; related: PostCard[] }

async function query<T>(cacheKey: string, groq: string, params: Record<string, string> = {}): Promise<T> {
  const search = [`query=${encodeURIComponent(groq)}`, ...Object.entries(params).map(([k, v]) => `${encodeURIComponent(`$${k}`)}=${encodeURIComponent(JSON.stringify(v))}`)].join("&")
  try {
    const res = await fetch(`https://${PROJECT}.apicdn.sanity.io/v2024-01-01/data/query/${DATASET}?${search}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const { result } = (await res.json()) as { result: T }
    AsyncStorage.setItem(cacheKey, JSON.stringify(result)).catch(() => {})
    return result
  } catch (err) {
    const saved = await AsyncStorage.getItem(cacheKey).catch(() => null)
    if (saved) return JSON.parse(saved) as T
    throw err
  }
}

export const usePosts = () =>
  useQuery({
    queryKey: ["blog-posts"],
    staleTime: 10 * 60_000,
    queryFn: () => query<PostCard[]>("finboom_blog_list", `*[_type == "post" && defined(slug.current)] | order(publishedAt desc) { ${CARD} }`),
  })

export const usePost = (slug: string) =>
  useQuery({
    queryKey: ["blog-post", slug],
    enabled: !!slug,
    staleTime: 10 * 60_000,
    queryFn: () =>
      query<Post | null>(
        `finboom_blog_post_${slug}`,
        `*[_type == "post" && slug.current == $slug][0] { ${CARD}, body,
          "related": *[_type == "post" && slug.current != $slug] { ${CARD}, "same": category == ^.category } | order(same desc, publishedAt desc)[0...3] }`,
        { slug },
      ),
  })

/** CDN address for a stored image ("image-<id>-<w>x<h>-<ext>"), cropped to the size needed. */
export function imageUrl(ref: string | undefined, w: number, h: number): string | undefined {
  const m = ref?.match(/^image-([a-zA-Z0-9]+)-(\d+x\d+)-([a-z]+)$/)
  return m ? `https://cdn.sanity.io/images/${PROJECT}/${DATASET}/${m[1]}-${m[2]}.${m[3]}?w=${w}&h=${h}&fit=crop&auto=format` : undefined
}

export function readingMinutes(body: Block[]): number {
  const words = body.reduce((n, b) => n + (b.children ?? []).reduce((x, c) => x + (c.text ?? "").split(/\s+/).filter(Boolean).length, 0), 0)
  return Math.max(1, Math.round(words / 200))
}

export const postDate = (iso: string, month: "short" | "long" = "short") =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month, year: "numeric" })
