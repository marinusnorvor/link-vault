// Server only: set, move or remove an item's reminder. Shared by the web app's server action and
// the extension API. The time is entered in the user's profile timezone and stored in UTC.
import { z } from "zod"
import type { Supabase } from "@/lib/items/mutations"
import { isValidDate, isValidTime, zonedToUtc } from "@/lib/zoned-time"

export const reminderInputSchema = z
  .object({
    date: z.string().refine(isValidDate, "Pick a valid date."),
    time: z.string().refine(isValidTime, "Pick a valid time."),
  })
  .nullable()

export type ReminderInput = z.infer<typeof reminderInputSchema>

const FIVE_YEARS = 5 * 366 * 86_400_000

// The UTC instant for a reminder, or an error message. Allows a minute of slack for "now".
export function reminderInstant(input: { date: string; time: string }, timeZone: string, now: Date = new Date()): { ok: true; remindAt: string } | { ok: false; error: string } {
  let instant: Date
  try {
    instant = zonedToUtc(input.date, input.time, timeZone)
  } catch {
    return { ok: false, error: "Pick a valid date and time." }
  }
  if (instant.getTime() < now.getTime() - 60_000) return { ok: false, error: "Pick a time in the future." }
  if (instant.getTime() > now.getTime() + FIVE_YEARS) return { ok: false, error: "Pick a time within the next five years." }
  return { ok: true, remindAt: instant.toISOString() }
}

export async function applyReminder(supabase: Supabase, userId: string, itemId: string, raw: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = reminderInputSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pick a valid date and time." }

  if (parsed.data === null) {
    const { error } = await supabase.from("reminders").delete().eq("item_id", itemId)
    return error ? { ok: false, error: "Could not remove the reminder. Try again." } : { ok: true }
  }

  const { data: profile } = await supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle()
  const when = reminderInstant(parsed.data, profile?.timezone ?? "UTC")
  if (!when.ok) return when

  // Update or insert explicitly: users may not change item_id, which an upsert would try to set.
  const { data: existing } = await supabase.from("reminders").select("id").eq("item_id", itemId).maybeSingle()
  const { error } = existing
    ? await supabase.from("reminders").update({ remind_at: when.remindAt }).eq("id", existing.id)
    : await supabase.from("reminders").insert({ item_id: itemId, remind_at: when.remindAt })
  return error ? { ok: false, error: "Could not save the reminder. Try again." } : { ok: true }
}
