// App-level types that mirror the database (lib/database.types.ts is generated from it).
import type { Database } from "@/lib/database.types"

type Tables = Database["public"]["Tables"]
export type ItemRow = Tables["items"]["Row"]
export type ItemType = Database["public"]["Enums"]["item_type"]
export type ItemSource = Database["public"]["Enums"]["item_source"]

export const ITEM_TYPES = ["opportunity", "article", "book", "paper", "tool", "other"] as const satisfies readonly ItemType[]

export const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  opportunity: "Opportunity",
  article: "Article",
  book: "Book",
  paper: "Paper",
  tool: "Tool",
  other: "Other",
}

// Types that show citation fields and an APA citation.
export function hasCitation(type: ItemType): boolean {
  return type === "article" || type === "book" || type === "paper"
}

export type Item = {
  id: string
  url: string
  title: string
  description: string | null
  imageUrl: string | null
  siteName: string | null
  type: ItemType
  organization: string | null
  note: string | null
  favorite: boolean
  notApplying: boolean
  source: ItemSource
  authors: string[]
  publishedOn: string | null
  publisher: string | null
  doi: string | null
  tags: string[]
  createdAt: string
  updatedAt: string
}

// Columns to select for an item, including its tag names.
export const ITEM_SELECT = "*, item_tags(tags(name))" as const

type ItemRowWithTags = ItemRow & { item_tags?: { tags: { name: string } | null }[] | null }

export function itemFromRow(row: ItemRowWithTags): Item {
  const tags = (row.item_tags ?? [])
    .map((link) => link.tags?.name)
    .filter((name): name is string => Boolean(name))
    .sort((a, b) => a.localeCompare(b))
  return {
    id: row.id,
    url: row.url,
    title: row.title,
    description: row.description,
    imageUrl: row.image_url,
    siteName: row.site_name,
    type: row.type,
    organization: row.organization,
    note: row.note,
    favorite: row.favorite,
    notApplying: row.not_applying,
    source: row.source,
    authors: row.authors ?? [],
    publishedOn: row.published_on,
    publisher: row.publisher,
    doi: row.doi,
    tags,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}
