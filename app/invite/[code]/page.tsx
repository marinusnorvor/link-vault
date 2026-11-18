import type { Metadata } from "next"
import { InviteSignup, InviteUnavailable } from "@/components/invite-signup"
import { hashInviteToken, inviteState, isInviteToken } from "@/lib/invites/token"
import { createAdminClient } from "@/lib/supabase/admin"

export const metadata: Metadata = { title: "You're invited · Link Vault", referrer: "no-referrer" }

// Shows the signup form only for an invite that is unused and not expired. Nothing is claimed
// here; the claim happens when the form is submitted (app/invite/[code]/actions.ts).
export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  if (!isInviteToken(code)) return <InviteUnavailable />
  const { data } = await createAdminClient().from("invites").select("status, expires_at").eq("token_hash", hashInviteToken(code)).maybeSingle()
  if (!data || inviteState(data) !== "unused") return <InviteUnavailable />
  return <InviteSignup code={code} />
}
