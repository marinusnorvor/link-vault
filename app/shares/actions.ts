"use server"

// Sharing and invites. Inputs are validated with zod. Shares and invites are written as the
// signed-in user (RLS); only the user lookup, invite redemption and share acceptance use the
// secret key, because they cross users.
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { generateInviteToken, inviteState } from "@/lib/invites/token"
import { loadItem } from "@/lib/items/mutations"
import { acceptShareCore } from "@/lib/shares/accept"
import { readSnapshot, snapshotFromItem } from "@/lib/shares/snapshot"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import type { InviteSummary, Item, Share } from "@/lib/types"

const SIGNED_OUT = "Your session has ended. Sign in again."
const LOOKUP_LIMIT = 20 // per minute
const id = z.uuid()

async function session() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  return typeof userId === "string" ? { supabase, userId } : null
}

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "")
}

// ------------------------------------------------------------------------------- user lookup
export type Recipient = { id: string; name: string }
export type FindRecipientResult = { ok: true; recipient: Recipient } | { ok: false; notFound?: boolean; error: string }

const lookupSchema = z.string().trim().min(1, "Type an email or username.").max(254)

// Exact match only, on email or username. Returns just an id and a display name.
export async function findRecipient(rawQuery: unknown): Promise<FindRecipientResult> {
  const query = lookupSchema.safeParse(rawQuery)
  if (!query.success) return { ok: false, error: query.error.issues[0]?.message ?? "Type an email or username." }
  const auth = await session()
  if (!auth) return { ok: false, error: SIGNED_OUT }

  const allowed = await auth.supabase.rpc("consume_rate_limit", { p_bucket: "user_lookup", p_limit: LOOKUP_LIMIT, p_window_seconds: 60 })
  if (allowed.error || allowed.data !== true) return { ok: false, error: "Too many lookups. Wait a minute and try again." }

  const value = query.data.toLowerCase()
  const email = z.email().safeParse(value)
  const username = /^@?([a-z0-9_]{3,30})$/.exec(value)?.[1]
  if (!email.success && !username) return { ok: false, error: "Type a full email address or a username." }

  const admin = createAdminClient()
  const lookup = admin.from("profiles").select("id, display_name, username")
  const { data } = email.success ? await lookup.eq("email", email.data).maybeSingle() : await lookup.eq("username", username!).maybeSingle()
  if (!data) return { ok: false, notFound: true, error: "No Link Vault account matches that." }
  if (data.id === auth.userId) return { ok: false, error: "That's you. Share it with someone else." }
  const name = data.display_name?.trim() || (data.username ? `@${data.username}` : email.success ? email.data : "Link Vault user")
  return { ok: true, recipient: { id: data.id, name } }
}

// ------------------------------------------------------------------------------- shares
const sendSchema = z.object({
  itemId: id,
  recipientId: id,
  message: z.string().trim().max(1000, "Keep the message under 1,000 characters.").nullish().transform((value) => value || null),
  includeNote: z.boolean(),
})

export async function sendShare(raw: unknown): Promise<{ ok: true; share: Share } | { ok: false; error: string }> {
  const input = sendSchema.safeParse(raw)
  if (!input.success) return { ok: false, error: input.error.issues[0]?.message ?? "Check the form." }
  const auth = await session()
  if (!auth) return { ok: false, error: SIGNED_OUT }
  if (input.data.recipientId === auth.userId) return { ok: false, error: "You cannot share with yourself." }

  // Read as the user: RLS guarantees only their own item can be shared.
  const item = await loadItem(auth.supabase, input.data.itemId)
  if (!item) return { ok: false, error: "This link no longer exists." }
  const { data: row, error } = await auth.supabase
    .from("shares")
    .insert({ recipient_id: input.data.recipientId, snapshot: snapshotFromItem(item, input.data.includeNote), message: input.data.message })
    .select("*")
    .single()
  if (error || !row) return { ok: false, error: "Could not share the link. Try again." }
  revalidatePath("/")

  const { data: person } = await createAdminClient().from("profiles").select("display_name, email").eq("id", row.recipient_id).maybeSingle()
  const snapshot = readSnapshot(row.snapshot)
  return {
    ok: true,
    share: {
      id: row.id, direction: "outbound", status: row.status, message: row.message, createdAt: row.created_at, respondedAt: row.responded_at,
      person: { name: person?.display_name?.trim() || person?.email || "A Link Vault user", email: person?.email ?? null },
      link: { url: snapshot.url, title: snapshot.title, description: snapshot.description, imageUrl: snapshot.image_url, siteName: snapshot.site_name, type: snapshot.type, note: snapshot.note ?? null },
    },
  }
}

export type AcceptShareResult = { ok: true; item: Item | null; alreadyInLibrary: boolean } | { ok: false; error: string }

export async function acceptShare(rawShareId: unknown): Promise<AcceptShareResult> {
  const shareId = id.safeParse(rawShareId)
  if (!shareId.success) return { ok: false, error: "Unknown share." }
  const auth = await session()
  if (!auth) return { ok: false, error: SIGNED_OUT }

  const result = await acceptShareCore(auth.supabase, createAdminClient(), auth.userId, shareId.data)
  if (!result.ok) return result
  revalidatePath("/")
  return { ok: true, item: result.itemId ? await loadItem(auth.supabase, result.itemId) : null, alreadyInLibrary: result.alreadyInLibrary }
}

export async function declineShare(rawShareId: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const shareId = id.safeParse(rawShareId)
  if (!shareId.success) return { ok: false, error: "Unknown share." }
  const auth = await session()
  if (!auth) return { ok: false, error: SIGNED_OUT }
  const { data, error } = await auth.supabase
    .from("shares")
    .update({ status: "declined", responded_at: new Date().toISOString() })
    .eq("id", shareId.data)
    .eq("recipient_id", auth.userId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle()
  if (error || !data) return { ok: false, error: "Could not decline this share." }
  revalidatePath("/")
  return { ok: true }
}

// ------------------------------------------------------------------------------- invites
export type CreateInviteResult = { ok: true; link: string; invite: InviteSummary } | { ok: false; error: string }

// The raw token is returned once, in the link, and never stored.
export async function createInvite(): Promise<CreateInviteResult> {
  const auth = await session()
  if (!auth) return { ok: false, error: SIGNED_OUT }
  if (!siteUrl()) return { ok: false, error: "Invites are not available right now." }
  const { count } = await auth.supabase.from("invites").select("id", { count: "exact", head: true }).eq("status", "unused").gt("expires_at", new Date().toISOString())
  if ((count ?? 0) >= 20) return { ok: false, error: "You have 20 open invites. Revoke some or wait until they are used." }

  const { token, hash } = generateInviteToken()
  const { data, error } = await auth.supabase.from("invites").insert({ token_hash: hash }).select("id, status, expires_at, used_at, created_at").single()
  if (error || !data) return { ok: false, error: "Could not create the invite. Try again." }
  revalidatePath("/")
  return { ok: true, link: `${siteUrl()}/invite/${token}`, invite: { id: data.id, state: inviteState(data), createdAt: data.created_at, expiresAt: data.expires_at, usedAt: data.used_at } }
}

export async function revokeInvite(rawId: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const inviteId = id.safeParse(rawId)
  if (!inviteId.success) return { ok: false, error: "Unknown invite." }
  const auth = await session()
  if (!auth) return { ok: false, error: SIGNED_OUT }
  const { data, error } = await auth.supabase.from("invites").update({ status: "revoked" }).eq("id", inviteId.data).eq("status", "unused").select("id").maybeSingle()
  if (error || !data) return { ok: false, error: "This invite can no longer be revoked." }
  revalidatePath("/")
  return { ok: true }
}
