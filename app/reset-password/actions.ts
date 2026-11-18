"use server"

// Password reset (decision 23): the link is emailed through Resend, not Supabase's built-in mail.
// requestPasswordReset always answers the same way, so it cannot be used to find out which
// emails have an account. A 2-minute cooldown per account stops inbox flooding.
import { redirect } from "next/navigation"
import { z } from "zod"
import { newPasswordSchema } from "@/lib/auth/password"
import { escapeHtml, sendEmail } from "@/lib/email/send"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

export type ResetRequestState = { sent?: boolean; error?: string }
export type ResetPasswordState = { error?: string }

const COOLDOWN_MS = 2 * 60 * 1000
const emailSchema = z.email().max(254)

function siteUrl(): string | null {
  const value = process.env.NEXT_PUBLIC_SITE_URL
  return value ? value.replace(/\/$/, "") : null
}

export async function requestPasswordReset(_previous: ResetRequestState, formData: FormData): Promise<ResetRequestState> {
  const email = emailSchema.safeParse(String(formData.get("email") ?? "").trim().toLowerCase())
  if (!email.success) return { error: "Enter a valid email address." }
  const site = siteUrl()
  if (!site) return { error: "Password reset is not available right now." }

  try {
    const admin = createAdminClient()
    const { data: profile } = await admin.from("profiles").select("id").eq("email", email.data).maybeSingle()
    if (profile) {
      const { data: found } = await admin.auth.admin.getUserById(profile.id)
      const lastSent = Date.parse(String(found.user?.app_metadata?.password_reset_sent_at ?? ""))
      if (!(lastSent > Date.now() - COOLDOWN_MS)) {
        const { data: link, error } = await admin.auth.admin.generateLink({ type: "recovery", email: email.data })
        if (!error && link.properties?.hashed_token) {
          const url = `${site}/reset-password?token_hash=${encodeURIComponent(link.properties.hashed_token)}`
          await sendEmail({
            to: email.data,
            subject: "Reset your Link Vault password",
            text: `Someone (hopefully you) asked to reset your Link Vault password.\n\nChoose a new password here: ${url}\n\nThe link works once and expires within an hour. If you did not ask for this, ignore this email; your password stays the same.`,
            html: `<!doctype html><html><body style="font-family:-apple-system,Segoe UI,Arial,sans-serif;color:#1c1c28"><div style="max-width:520px;margin:0 auto;padding:32px 20px"><p style="font-size:14px">Someone (hopefully you) asked to reset your Link Vault password.</p><p style="margin:24px 0"><a href="${escapeHtml(url)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 16px;border-radius:8px">Choose a new password</a></p><p style="font-size:12px;color:#6b6b80">The link works once and expires within an hour. If you did not ask for this, ignore this email; your password stays the same.</p></div></body></html>`,
          })
          await admin.auth.admin.updateUserById(profile.id, { app_metadata: { ...found.user?.app_metadata, password_reset_sent_at: new Date().toISOString() } })
        }
      }
    }
  } catch {
    // Same answer either way; nothing about the account is revealed.
  }
  return { sent: true }
}

export async function resetPassword(_previous: ResetPasswordState, formData: FormData): Promise<ResetPasswordState> {
  const tokenHash = z.string().min(10).max(500).safeParse(String(formData.get("token_hash") ?? ""))
  const password = newPasswordSchema.safeParse(String(formData.get("password") ?? ""))
  if (!tokenHash.success) return { error: "This reset link is not valid. Request a new one." }
  if (!password.success) return { error: password.error.issues[0]?.message ?? "Choose another password." }
  if (formData.get("password") !== formData.get("confirm")) return { error: "The two passwords do not match." }

  // The token is only used here, on submit, so email scanners that open links cannot use it up.
  const supabase = await createClient()
  const { error: verifyError } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: tokenHash.data })
  if (verifyError) return { error: "This reset link has expired or was already used. Request a new one." }
  const { error } = await supabase.auth.updateUser({ password: password.data })
  if (error) return { error: error.code === "same_password" ? "Choose a password you have not used for this account." : "Could not set the new password. Try again." }
  redirect("/")
}
