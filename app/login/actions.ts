"use server"

import { redirect } from "next/navigation"
import { z } from "zod"
import { safeNextPath } from "@/lib/auth/route-access"
import { createClient } from "@/lib/supabase/server"

const signInSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
})

export type SignInState = { error?: string; email?: string }

export async function signIn(_previous: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim()
  const parsed = signInSchema.safeParse({ email, password: formData.get("password") })
  if (!parsed.success) return { error: "Enter a valid email address and your password.", email }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error) {
    if (error.code === "invalid_credentials") return { error: "That email and password don't match.", email }
    if (error.code === "over_request_rate_limit") return { error: "Too many attempts. Wait a minute and try again.", email }
    return { error: "We couldn't sign you in right now. Please try again.", email }
  }

  // Back to the page that sent the visitor to sign in (checked again here: form data is untrusted).
  redirect(safeNextPath(formData.get("next")) ?? "/")
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/login")
}
