// Server-only item writes, shared by the web app's server actions (cookie session) and the
// extension API (bearer token). The caller passes a Supabase client that acts as the user, so
// row-level security applies either way.
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import { firstError, itemInputSchema, type ParsedItemInput } from "@/lib/items/schema"
import { ITEM_SELECT, itemFromRow, type Item } from "@/lib/types"
import { normalizeUrl } from "@/lib/url/normalize"

export type Supabase = SupabaseClient<Database>

export type ItemResult =
  | { ok: true; item: Item }
  | { ok: false; error: string; duplicate?: { id: string; title: string } }

export function itemColumns(input: ParsedItemInput, urlNormalized: string) {
  return {
    url: input.url,
    url_normalized: urlNormalized,
    title: input.title,
    description: input.description,
    image_url: input.imageUrl,
    site_name: input.siteName,
    type: input.type,
    organization: input.organization,
    note: input.note,
    favorite: input.favorite,
    authors: input.authors.length ? input.authors : null,
    published_on: input.publishedOn,
    publisher: input.publisher,
    doi: input.doi,
  }
}

export async function loadItem(supabase: Supabase, id: string): Promise<Item | null> {
  const { data } = await supabase.from("items").select(ITEM_SELECT).eq("id", id).maybeSingle()
  return data ? itemFromRow(data) : null
}

export async function findByNormalizedUrl(supabase: Supabase, urlNormalized: string) {
  const { data } = await supabase.from("items").select("id, title").eq("url_normalized", urlNormalized).maybeSingle()
  return data ?? undefined
}

export async function setItemTags(supabase: Supabase, itemId: string, tags: string[]) {
  const { error } = await supabase.rpc("set_item_tags", { p_item_id: itemId, p_names: tags })
  return !error
}

// Validates and creates an item with its tags. On a duplicate URL, returns the existing item.
export async function insertItem(supabase: Supabase, raw: unknown, source: "manual" | "extension"): Promise<ItemResult> {
  const parsed = itemInputSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) }
  const urlNormalized = normalizeUrl(parsed.data.url)!

  const { data, error } = await supabase
    .from("items")
    .insert({ ...itemColumns(parsed.data, urlNormalized), source })
    .select("id")
    .single()
  if (error?.code === "23505") {
    return { ok: false, error: "This link is already in your library.", duplicate: await findByNormalizedUrl(supabase, urlNormalized) }
  }
  if (error || !data) return { ok: false, error: "Could not save the link. Try again." }

  if (!(await setItemTags(supabase, data.id, parsed.data.tags))) {
    // Keep things consistent: an item is saved with its tags or not at all.
    await supabase.from("items").delete().eq("id", data.id)
    return { ok: false, error: "Could not save the tags. Try again." }
  }

  const item = await loadItem(supabase, data.id)
  return item ? { ok: true, item } : { ok: false, error: "Could not load the saved link." }
}
