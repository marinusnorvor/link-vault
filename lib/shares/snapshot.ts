// Share snapshots (decision 7): a copy of the shared fields at send time. The private note is
// included only when the sender chooses (decision 8). A snapshot comes from another user, so it
// is validated again with the normal item rules before it becomes the recipient's item.
import type { ItemInput } from "@/lib/items/schema"
import { ITEM_TYPES, type Item, type ItemType } from "@/lib/types"

export type ShareSnapshot = {
  url: string
  title: string
  description: string | null
  image_url: string | null
  site_name: string | null
  type: ItemType
  organization: string | null
  authors: string[]
  published_on: string | null
  publisher: string | null
  doi: string | null
  note?: string | null
}

export function snapshotFromItem(item: Item, includeNote: boolean): ShareSnapshot {
  return {
    url: item.url,
    title: item.title,
    description: item.description,
    image_url: item.imageUrl,
    site_name: item.siteName,
    type: item.type,
    organization: item.organization,
    authors: item.authors,
    published_on: item.publishedOn,
    publisher: item.publisher,
    doi: item.doi,
    ...(includeNote && item.note ? { note: item.note } : {}),
  }
}

const text = (value: unknown): string | null => (typeof value === "string" ? value : null)

// Reads a stored snapshot defensively (any shape) for display and for creating an item.
export function readSnapshot(raw: unknown): ShareSnapshot {
  const value = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const type = ITEM_TYPES.includes(value.type as ItemType) ? (value.type as ItemType) : "other"
  const authors = Array.isArray(value.authors) ? value.authors.filter((author): author is string => typeof author === "string") : []
  return {
    url: text(value.url) ?? "",
    title: text(value.title) ?? "",
    description: text(value.description),
    image_url: text(value.image_url),
    site_name: text(value.site_name),
    type,
    organization: text(value.organization),
    authors,
    published_on: text(value.published_on),
    publisher: text(value.publisher),
    doi: text(value.doi),
    note: text(value.note),
  }
}

// Item input for the recipient's copy; the caller validates it with itemInputSchema.
export function itemInputFromSnapshot(snapshot: ShareSnapshot): ItemInput {
  return {
    url: snapshot.url,
    title: snapshot.title,
    description: snapshot.description,
    imageUrl: snapshot.image_url,
    siteName: snapshot.site_name,
    type: snapshot.type,
    organization: snapshot.organization,
    note: snapshot.note ?? null,
    favorite: false,
    tags: [],
    authors: snapshot.authors,
    publishedOn: snapshot.published_on,
    publisher: snapshot.publisher,
    doi: snapshot.doi,
  }
}
