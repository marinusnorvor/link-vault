// Server only: the signed-in user's shares (sent and received), with the other person's name.
// Shares are read as the user (RLS). Names come from the admin client, because users cannot read
// each other's profiles; only the display name and email of people they share with are returned.
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import type { InviteSummary, Share } from "@/lib/types"
import { inviteState } from "@/lib/invites/token"
import { readSnapshot } from "./snapshot"

export async function listShares(userId: string): Promise<Share[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from("shares").select("*").order("created_at", { ascending: false }).limit(200)
  if (error) throw new Error("Could not load your shared links.")
  if (data.length === 0) return []

  const otherIds = [...new Set(data.map((share) => (share.sender_id === userId ? share.recipient_id : share.sender_id)))]
  const { data: people } = await createAdminClient().from("profiles").select("id, display_name, email").in("id", otherIds)
  const byId = new Map((people ?? []).map((person) => [person.id, person]))

  return data.map((share) => {
    const inbound = share.recipient_id === userId
    const other = byId.get(inbound ? share.sender_id : share.recipient_id)
    const snapshot = readSnapshot(share.snapshot)
    return {
      id: share.id,
      direction: inbound ? "inbound" : "outbound",
      status: share.status,
      message: share.message,
      createdAt: share.created_at,
      respondedAt: share.responded_at,
      person: { name: other?.display_name?.trim() || other?.email || "A Link Vault user", email: other?.email ?? null },
      link: { url: snapshot.url, title: snapshot.title, description: snapshot.description, imageUrl: snapshot.image_url, siteName: snapshot.site_name, type: snapshot.type, note: snapshot.note ?? null },
    }
  })
}

export async function listInvites(): Promise<InviteSummary[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from("invites").select("id, status, expires_at, used_at, created_at").order("created_at", { ascending: false }).limit(100)
  if (error) throw new Error("Could not load your invites.")
  return data.map((row) => ({ id: row.id, state: inviteState(row), createdAt: row.created_at, expiresAt: row.expires_at, usedAt: row.used_at }))
}
