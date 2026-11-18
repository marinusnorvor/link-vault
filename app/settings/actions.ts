"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { displayNameSchema } from "@/lib/display-name"
import { createClient } from "@/lib/supabase/server"
import { timeZoneSchema } from "@/lib/timezone"

type ProfileChange = { timezone: string } | { display_name: string | null } | { email_reminders: boolean }
type UpdateResult<T> = { ok: true; row: T } | { ok: false; error: string }

// Updates the signed-in user's own profile row. RLS and column grants enforce this in the
// database too; the filter on id makes it explicit.
async function updateOwnProfile<T>(change: ProfileChange, columns: string, failure: string): Promise<UpdateResult<T>> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (typeof userId !== "string") return { ok: false, error: "Your session has ended. Sign in again." }

  const { data, error } = await supabase.from("profiles").update(change).eq("id", userId).select(columns).maybeSingle()
  if (error || !data) return { ok: false, error: failure }

  revalidatePath("/")
  return { ok: true, row: data as T }
}

export type SaveTimezoneResult = { ok: true; timezone: string } | { ok: false; error: string }

export async function saveTimezone(value: unknown): Promise<SaveTimezoneResult> {
  const parsed = timeZoneSchema.safeParse(value)
  if (!parsed.success) return { ok: false, error: "Choose a timezone from the list." }
  const result = await updateOwnProfile<{ timezone: string }>({ timezone: parsed.data }, "timezone", "Could not save your timezone. Try again.")
  return result.ok ? { ok: true, timezone: result.row.timezone } : result
}

export type SaveDisplayNameResult = { ok: true; displayName: string | null } | { ok: false; error: string }

export async function saveDisplayName(value: unknown): Promise<SaveDisplayNameResult> {
  const parsed = displayNameSchema.safeParse(value)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid name." }
  const result = await updateOwnProfile<{ display_name: string | null }>({ display_name: parsed.data }, "display_name", "Could not save your name. Try again.")
  return result.ok ? { ok: true, displayName: result.row.display_name } : result
}

export type SaveEmailRemindersResult = { ok: true; emailReminders: boolean } | { ok: false; error: string }

export async function saveEmailReminders(value: unknown): Promise<SaveEmailRemindersResult> {
  const parsed = z.boolean().safeParse(value)
  if (!parsed.success) return { ok: false, error: "Choose on or off." }
  const result = await updateOwnProfile<{ email_reminders: boolean }>({ email_reminders: parsed.data }, "email_reminders", "Could not save the setting. Try again.")
  return result.ok ? { ok: true, emailReminders: result.row.email_reminders } : result
}
