// Accepting a share (ARCHITECTURE.md, decision 29). Idempotent: a double click, a second tab or a
// retry never creates two items.
//   1. Claim: the recipient's own client moves the share from pending to accepted in one
//      statement. Only one caller can win that.
//   2. The snapshot is validated with the normal item rules (it comes from another user).
//   3. Server code (secret key) creates the recipient's copy with source = 'shared'. If the URL is
//      already in their library, their item is left unchanged ("Already in your library").
// If step 2 or 3 fails, the share goes back to pending so it can be tried again.
import { itemColumns, type Supabase } from "@/lib/items/mutations"
import { itemInputSchema } from "@/lib/items/schema"
import { normalizeUrl } from "@/lib/url/normalize"
import { itemInputFromSnapshot, readSnapshot } from "./snapshot"

export type AcceptResult =
  | { ok: true; itemId: string | null; alreadyInLibrary: boolean }
  | { ok: false; error: string }

async function existingItemId(client: Supabase, url: string): Promise<string | null> {
  const normalized = normalizeUrl(url)
  if (!normalized) return null
  const { data } = await client.from("items").select("id").eq("url_normalized", normalized).maybeSingle()
  return data?.id ?? null
}

export async function acceptShareCore(user: Supabase, admin: Supabase, userId: string, shareId: string): Promise<AcceptResult> {
  const { data: claimed } = await user
    .from("shares")
    .update({ status: "accepted", responded_at: new Date().toISOString() })
    .eq("id", shareId)
    .eq("recipient_id", userId)
    .eq("status", "pending")
    .select("id, sender_id, snapshot")
    .maybeSingle()

  if (!claimed) {
    // Someone (usually this same user, a moment ago) already answered it.
    const { data: share } = await user.from("shares").select("status, snapshot, recipient_id").eq("id", shareId).maybeSingle()
    if (!share || share.recipient_id !== userId) return { ok: false, error: "This share no longer exists." }
    if (share.status === "declined") return { ok: false, error: "You declined this share." }
    return { ok: true, itemId: await existingItemId(user, readSnapshot(share.snapshot).url), alreadyInLibrary: true }
  }

  const backToPending = () => admin.from("shares").update({ status: "pending", responded_at: null }).eq("id", shareId)
  const parsed = itemInputSchema.safeParse(itemInputFromSnapshot(readSnapshot(claimed.snapshot)))
  if (!parsed.success) {
    await backToPending()
    return { ok: false, error: "This shared link has details that cannot be saved." }
  }
  const urlNormalized = normalizeUrl(parsed.data.url)!

  const { data: created, error } = await admin
    .from("items")
    .insert({ ...itemColumns(parsed.data, urlNormalized), owner_id: userId, source: "shared", shared_from: claimed.sender_id })
    .select("id")
    .single()
  if (error?.code === "23505") return { ok: true, itemId: await existingItemId(user, parsed.data.url), alreadyInLibrary: true }
  if (error || !created) {
    await backToPending()
    return { ok: false, error: "Could not add the link to your library. Try again." }
  }
  return { ok: true, itemId: created.id, alreadyInLibrary: false }
}
