"use server"

// Profile & answers: create, edit and delete saved answers. Validated with zod; RLS applies.
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { profileEntrySchema } from "@/lib/profile-entries"
import { createClient } from "@/lib/supabase/server"
import { profileEntryFromRow, type ProfileEntry } from "@/lib/types"

export type ProfileEntryResult = { ok: true; entry: ProfileEntry } | { ok: false; error: string }

const SIGNED_OUT = "Your session has ended. Sign in again."

async function signedInClient() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  return typeof data?.claims?.sub === "string" ? supabase : null
}

// Creates an entry (id null) or replaces an existing one.
export async function saveProfileEntry(rawId: unknown, raw: unknown): Promise<ProfileEntryResult> {
  const id = z.uuid().nullable().safeParse(rawId)
  const input = profileEntrySchema.safeParse(raw)
  if (!id.success) return { ok: false, error: "Unknown answer." }
  if (!input.success) return { ok: false, error: input.error.issues[0]?.message ?? "Check the form." }
  const supabase = await signedInClient()
  if (!supabase) return { ok: false, error: SIGNED_OUT }

  const { data, error } = id.data
    ? await supabase.from("profile_entries").update(input.data).eq("id", id.data).select("*").maybeSingle()
    : await supabase.from("profile_entries").insert(input.data).select("*").single()
  if (error) return { ok: false, error: "Could not save the answer. Try again." }
  if (!data) return { ok: false, error: "This answer no longer exists." }
  revalidatePath("/")
  return { ok: true, entry: profileEntryFromRow(data) }
}

export async function deleteProfileEntry(rawId: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const id = z.uuid().safeParse(rawId)
  if (!id.success) return { ok: false, error: "Unknown answer." }
  const supabase = await signedInClient()
  if (!supabase) return { ok: false, error: SIGNED_OUT }
  const { data, error } = await supabase.from("profile_entries").delete().eq("id", id.data).select("id")
  if (error || !data.length) return { ok: false, error: "Could not delete the answer. Try again." }
  revalidatePath("/")
  return { ok: true }
}
