"use server"

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { timeZoneSchema } from "@/lib/timezone"

export type SaveTimezoneResult = { ok: true; timezone: string } | { ok: false; error: string }

// Saves the signed-in user's timezone. Validated here; RLS limits the update to their own row.
export async function saveTimezone(value: unknown): Promise<SaveTimezoneResult> {
  const parsed = timeZoneSchema.safeParse(value)
  if (!parsed.success) return { ok: false, error: "Choose a timezone from the list." }

  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (typeof userId !== "string") return { ok: false, error: "Your session has ended. Sign in again." }

  const { data, error } = await supabase
    .from("profiles")
    .update({ timezone: parsed.data })
    .eq("id", userId)
    .select("timezone")
    .maybeSingle()
  if (error || !data) return { ok: false, error: "Could not save your timezone. Try again." }

  revalidatePath("/")
  return { ok: true, timezone: data.timezone }
}
