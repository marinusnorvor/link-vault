"use server"

// Invite signup: redeem the invite (lib/invites/redeem.ts), then sign the new user in.
import { redirect } from "next/navigation"
import { redeemInviteCore } from "@/lib/invites/redeem"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

export type RedeemState = { error?: string; name?: string; email?: string }

export async function redeemInvite(_previous: RedeemState, formData: FormData): Promise<RedeemState> {
  const fields = { name: String(formData.get("name") ?? ""), email: String(formData.get("email") ?? ""), password: String(formData.get("password") ?? "") }
  const result = await redeemInviteCore(createAdminClient(), formData.get("code"), fields)
  if (!result.ok) return { error: result.error, name: fields.name, email: fields.email }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email: result.email, password: fields.password })
  // New users land on the extension page first, with a welcome header and a way to skip it.
  redirect(error ? "/login" : "/extension?welcome=1")
}
