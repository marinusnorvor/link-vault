"use server"

// Server actions for saved links. Each one validates its input with zod, then talks to the
// database as the signed-in user, so row-level security decides what they may touch.
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { firstError, itemInputSchema, type ParsedItemInput } from "@/lib/items/schema"
import { createClient } from "@/lib/supabase/server"
import { ITEM_SELECT, itemFromRow, type Item, type ItemSource } from "@/lib/types"
import { normalizeUrl } from "@/lib/url/normalize"

export type ItemResult =
  | { ok: true; item: Item }
  | { ok: false; error: string; duplicate?: { id: string; title: string } }

type Supabase = Awaited<ReturnType<typeof createClient>>

const idSchema = z.uuid()
const SIGNED_OUT = "Your session has ended. Sign in again."

async function signedInClient(): Promise<Supabase | null> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  return typeof data?.claims?.sub === "string" ? supabase : null
}

function columns(input: ParsedItemInput, urlNormalized: string) {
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

async function loadItem(supabase: Supabase, id: string): Promise<Item | null> {
  const { data } = await supabase.from("items").select(ITEM_SELECT).eq("id", id).maybeSingle()
  return data ? itemFromRow(data) : null
}

async function duplicateOf(supabase: Supabase, urlNormalized: string) {
  const { data } = await supabase.from("items").select("id, title").eq("url_normalized", urlNormalized).maybeSingle()
  return data ?? undefined
}

async function setTags(supabase: Supabase, itemId: string, tags: string[]) {
  const { error } = await supabase.rpc("set_item_tags", { p_item_id: itemId, p_names: tags })
  return !error
}

// Creates an item. Used by the web app ("manual") and, later, the extension ("extension").
export async function createItem(raw: unknown, rawSource: Exclude<ItemSource, "shared"> = "manual"): Promise<ItemResult> {
  // Server actions can be called with any arguments, so the source is validated like the rest.
  const source = z.enum(["manual", "extension"]).safeParse(rawSource)
  if (!source.success) return { ok: false, error: "Unknown source." }
  const parsed = itemInputSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) }
  const urlNormalized = normalizeUrl(parsed.data.url)!
  const supabase = await signedInClient()
  if (!supabase) return { ok: false, error: SIGNED_OUT }

  const { data, error } = await supabase
    .from("items")
    .insert({ ...columns(parsed.data, urlNormalized), source: source.data })
    .select("id")
    .single()
  if (error?.code === "23505") {
    return { ok: false, error: "This link is already in your library.", duplicate: await duplicateOf(supabase, urlNormalized) }
  }
  if (error || !data) return { ok: false, error: "Could not save the link. Try again." }

  if (!(await setTags(supabase, data.id, parsed.data.tags))) {
    // Keep things consistent: an item is saved with its tags or not at all.
    await supabase.from("items").delete().eq("id", data.id)
    return { ok: false, error: "Could not save the tags. Try again." }
  }

  const item = await loadItem(supabase, data.id)
  if (!item) return { ok: false, error: "Could not load the saved link." }
  revalidatePath("/")
  return { ok: true, item }
}

// Replaces all editable fields of an item (the form always sends the whole item).
export async function updateItem(rawId: unknown, raw: unknown): Promise<ItemResult> {
  const id = idSchema.safeParse(rawId)
  if (!id.success) return { ok: false, error: "Unknown link." }
  const parsed = itemInputSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) }
  const urlNormalized = normalizeUrl(parsed.data.url)!
  const supabase = await signedInClient()
  if (!supabase) return { ok: false, error: SIGNED_OUT }

  const { data, error } = await supabase
    .from("items")
    .update(columns(parsed.data, urlNormalized))
    .eq("id", id.data)
    .select("id")
    .maybeSingle()
  if (error?.code === "23505") {
    return { ok: false, error: "Another saved link already has this URL.", duplicate: await duplicateOf(supabase, urlNormalized) }
  }
  if (error) return { ok: false, error: "Could not save your changes. Try again." }
  if (!data) return { ok: false, error: "This link no longer exists." }

  if (!(await setTags(supabase, id.data, parsed.data.tags))) return { ok: false, error: "Could not save the tags. Try again." }

  const item = await loadItem(supabase, id.data)
  if (!item) return { ok: false, error: "This link no longer exists." }
  revalidatePath("/")
  return { ok: true, item }
}

export async function setFavorite(rawId: unknown, rawFavorite: unknown): Promise<ItemResult> {
  const id = idSchema.safeParse(rawId)
  const favorite = z.boolean().safeParse(rawFavorite)
  if (!id.success || !favorite.success) return { ok: false, error: "Unknown link." }
  const supabase = await signedInClient()
  if (!supabase) return { ok: false, error: SIGNED_OUT }

  const { data, error } = await supabase.from("items").update({ favorite: favorite.data }).eq("id", id.data).select("id").maybeSingle()
  if (error) return { ok: false, error: "Could not update favorites. Try again." }
  if (!data) return { ok: false, error: "This link no longer exists." }
  const item = await loadItem(supabase, id.data)
  if (!item) return { ok: false, error: "This link no longer exists." }
  revalidatePath("/")
  return { ok: true, item }
}

export async function deleteItem(rawId: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const id = idSchema.safeParse(rawId)
  if (!id.success) return { ok: false, error: "Unknown link." }
  const supabase = await signedInClient()
  if (!supabase) return { ok: false, error: SIGNED_OUT }

  const { data, error } = await supabase.from("items").delete().eq("id", id.data).select("id")
  if (error) return { ok: false, error: "Could not delete the link. Try again." }
  if (!data.length) return { ok: false, error: "This link no longer exists." }
  revalidatePath("/")
  return { ok: true }
}

// "Not applying" hides an opportunity from the Opportunities page; the link stays in the library.
export async function setNotApplying(rawId: unknown, rawValue: unknown): Promise<ItemResult> {
  const id = idSchema.safeParse(rawId)
  const value = z.boolean().safeParse(rawValue)
  if (!id.success || !value.success) return { ok: false, error: "Unknown link." }
  const supabase = await signedInClient()
  if (!supabase) return { ok: false, error: SIGNED_OUT }

  const { data, error } = await supabase.from("items").update({ not_applying: value.data }).eq("id", id.data).select("id").maybeSingle()
  if (error) return { ok: false, error: "Could not update the opportunity. Try again." }
  if (!data) return { ok: false, error: "This link no longer exists." }
  const item = await loadItem(supabase, id.data)
  if (!item) return { ok: false, error: "This link no longer exists." }
  revalidatePath("/")
  return { ok: true, item }
}
