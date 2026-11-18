"use server"

// Server actions for saved links. Each one validates its input with zod, then talks to the
// database as the signed-in user, so row-level security decides what they may touch.
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { findByNormalizedUrl, insertItem, itemColumns, loadItem, setItemTags, type ItemResult } from "@/lib/items/mutations"
import { applyReminder } from "@/lib/items/reminders"
import { firstError, itemInputSchema } from "@/lib/items/schema"
import { createClient } from "@/lib/supabase/server"
import { normalizeUrl } from "@/lib/url/normalize"

export type { ItemResult } from "@/lib/items/mutations"

type Supabase = Awaited<ReturnType<typeof createClient>>

const idSchema = z.uuid()
const SIGNED_OUT = "Your session has ended. Sign in again."

async function signedInClient(): Promise<Supabase | null> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  return typeof data?.claims?.sub === "string" ? supabase : null
}

// Creates an item from the web app. The extension saves through /api/extension/items.
export async function createItem(raw: unknown): Promise<ItemResult> {
  const supabase = await signedInClient()
  if (!supabase) return { ok: false, error: SIGNED_OUT }
  const result = await insertItem(supabase, raw, "manual")
  if (result.ok) revalidatePath("/")
  return result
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
    .update(itemColumns(parsed.data, urlNormalized))
    .eq("id", id.data)
    .select("id")
    .maybeSingle()
  if (error?.code === "23505") {
    return { ok: false, error: "Another saved link already has this URL.", duplicate: await findByNormalizedUrl(supabase, urlNormalized) }
  }
  if (error) return { ok: false, error: "Could not save your changes. Try again." }
  if (!data) return { ok: false, error: "This link no longer exists." }

  if (!(await setItemTags(supabase, id.data, parsed.data.tags))) return { ok: false, error: "Could not save the tags. Try again." }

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

// Sets, moves or removes (null) the item's reminder; the time is in the user's timezone.
export async function setReminder(rawId: unknown, rawInput: unknown): Promise<ItemResult> {
  const id = idSchema.safeParse(rawId)
  if (!id.success) return { ok: false, error: "Unknown link." }
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (typeof userId !== "string") return { ok: false, error: SIGNED_OUT }

  const result = await applyReminder(supabase, userId, id.data, rawInput)
  if (!result.ok) return result
  const item = await loadItem(supabase, id.data)
  if (!item) return { ok: false, error: "This link no longer exists." }
  revalidatePath("/")
  return { ok: true, item }
}
