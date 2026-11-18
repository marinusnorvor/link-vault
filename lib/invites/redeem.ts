// Invite redemption with the secret-key client (ARCHITECTURE.md, invite-only authentication):
//   1. claim the invite atomically (unused and not expired -> used); only one attempt can win,
//   2. create the user with the admin API, email already confirmed (the database trigger creates
//      the profile row with the display name),
//   3. attach the new user to the invite.
// If creating the user fails, the claim is released so the invite can still be used.
import { z } from "zod"
import { newPasswordSchema } from "@/lib/auth/password"
import type { Supabase } from "@/lib/items/mutations"
import { hashInviteToken, isInviteToken } from "./token"

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Add your name.").max(100, "Use at most 100 characters."),
  email: z.email("Enter a valid email address.").max(254),
  password: newPasswordSchema,
})

export const INVITE_UNAVAILABLE = "This invite link was already used, has expired, or was revoked. Ask your friend for a new one."

export type RedeemResult = { ok: true; userId: string; email: string } | { ok: false; error: string }

export async function redeemInviteCore(admin: Supabase, token: unknown, raw: { name: string; email: string; password: string }): Promise<RedeemResult> {
  if (!isInviteToken(token)) return { ok: false, error: INVITE_UNAVAILABLE }
  const parsed = signupSchema.safeParse({ ...raw, email: raw.email.trim().toLowerCase() })
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." }

  const { data: inviteId } = await admin.rpc("claim_invite", { p_token_hash: hashInviteToken(token) })
  if (!inviteId) return { ok: false, error: INVITE_UNAVAILABLE }

  const { data: created, error } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { display_name: parsed.data.name },
  })
  if (error || !created.user) {
    await admin.rpc("release_invite", { p_id: inviteId })
    if (error?.code === "email_exists") return { ok: false, error: "An account with this email already exists. Sign in instead." }
    if (error?.code === "weak_password") return { ok: false, error: "Choose a stronger password." }
    return { ok: false, error: "Could not create your account. Try again." }
  }
  await admin.rpc("complete_invite", { p_id: inviteId, p_user: created.user.id })
  return { ok: true, userId: created.user.id, email: parsed.data.email }
}
