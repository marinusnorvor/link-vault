"use server"

// Server actions for applications and their checklists. Inputs are validated with zod; queries
// run as the signed-in user, so RLS limits them to the user's own rows.
import { revalidatePath } from "next/cache"
import { z } from "zod"
import { createClient } from "@/lib/supabase/server"
import { APPLICATION_SELECT, APPLICATION_STATUSES, applicationFromRow, type Application } from "@/lib/types"
import { deadlineFromDate, isValidDate } from "@/lib/zoned-time"

export type ApplicationResult = { ok: true; application: Application } | { ok: false; error: string }

type Supabase = Awaited<ReturnType<typeof createClient>>

const SIGNED_OUT = "Your session has ended. Sign in again."
const STARTER_CHECKLIST = ["Review the requirements", "Prepare application materials", "Submit the application"]

const id = z.uuid()
const optionalDate = z
  .string()
  .trim()
  .nullish()
  .transform((value) => value || null)
  .refine((value) => value === null || isValidDate(value), "Use a valid date.")

const startSchema = z.object({ deadline: optionalDate, starterChecklist: z.boolean() })
const updateSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
  deadline: optionalDate,
  appliedOn: optionalDate,
  notes: z.string().trim().max(20000, "Notes can be at most 20,000 characters.").nullish().transform((value) => value || null),
})
const labelSchema = z.string().trim().min(1, "Write something first.").max(300, "Keep it under 300 characters.")

async function session(): Promise<{ supabase: Supabase; userId: string } | null> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  return typeof userId === "string" ? { supabase, userId } : null
}

async function userTimeZone(supabase: Supabase, userId: string): Promise<string> {
  const { data } = await supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle()
  return data?.timezone ?? "UTC"
}

async function load(supabase: Supabase, applicationId: string): Promise<ApplicationResult> {
  const { data } = await supabase.from("applications").select(APPLICATION_SELECT).eq("id", applicationId).maybeSingle()
  if (!data) return { ok: false, error: "This application no longer exists." }
  revalidatePath("/")
  return { ok: true, application: applicationFromRow(data) }
}

export async function startApplication(rawItemId: unknown, rawInput: unknown): Promise<ApplicationResult> {
  const itemId = id.safeParse(rawItemId)
  const input = startSchema.safeParse(rawInput)
  if (!itemId.success) return { ok: false, error: "Unknown opportunity." }
  if (!input.success) return { ok: false, error: input.error.issues[0]?.message ?? "Check the form." }
  const auth = await session()
  if (!auth) return { ok: false, error: SIGNED_OUT }
  const { supabase, userId } = auth

  const { data: item } = await supabase.from("items").select("id, type").eq("id", itemId.data).maybeSingle()
  if (!item) return { ok: false, error: "This opportunity no longer exists." }
  if (item.type !== "opportunity") return { ok: false, error: "Only opportunities can have an application." }

  const deadline = input.data.deadline ? deadlineFromDate(input.data.deadline, await userTimeZone(supabase, userId)) : null
  const { data: created, error } = await supabase.from("applications").insert({ item_id: itemId.data, deadline }).select("id").single()
  if (error?.code === "23505") return { ok: false, error: "You already started an application for this opportunity." }
  if (error || !created) return { ok: false, error: "Could not start the application. Try again." }

  if (input.data.starterChecklist) {
    const entries = STARTER_CHECKLIST.map((label, position) => ({ application_id: created.id, label, position }))
    const { error: checklistError } = await supabase.from("checklist_entries").insert(entries)
    if (checklistError) {
      await supabase.from("applications").delete().eq("id", created.id)
      return { ok: false, error: "Could not create the checklist. Try again." }
    }
  }
  // Starting an application means the user is applying after all.
  await supabase.from("items").update({ not_applying: false }).eq("id", itemId.data)
  return load(supabase, created.id)
}

export async function updateApplication(rawId: unknown, rawInput: unknown): Promise<ApplicationResult> {
  const applicationId = id.safeParse(rawId)
  const input = updateSchema.safeParse(rawInput)
  if (!applicationId.success) return { ok: false, error: "Unknown application." }
  if (!input.success) return { ok: false, error: input.error.issues[0]?.message ?? "Check the form." }
  const auth = await session()
  if (!auth) return { ok: false, error: SIGNED_OUT }
  const { supabase, userId } = auth

  const deadline = input.data.deadline ? deadlineFromDate(input.data.deadline, await userTimeZone(supabase, userId)) : null
  const { data, error } = await supabase
    .from("applications")
    .update({ status: input.data.status, deadline, applied_on: input.data.appliedOn, notes: input.data.notes })
    .eq("id", applicationId.data)
    .select("id")
    .maybeSingle()
  if (error) return { ok: false, error: "Could not save the application. Try again." }
  if (!data) return { ok: false, error: "This application no longer exists." }
  return load(supabase, applicationId.data)
}

export async function addChecklistEntry(rawApplicationId: unknown, rawLabel: unknown): Promise<ApplicationResult> {
  const applicationId = id.safeParse(rawApplicationId)
  const label = labelSchema.safeParse(rawLabel)
  if (!applicationId.success) return { ok: false, error: "Unknown application." }
  if (!label.success) return { ok: false, error: label.error.issues[0]?.message ?? "Check the text." }
  const auth = await session()
  if (!auth) return { ok: false, error: SIGNED_OUT }
  const { supabase } = auth

  const { data: last } = await supabase.from("checklist_entries").select("position").eq("application_id", applicationId.data).order("position", { ascending: false }).limit(1).maybeSingle()
  const { count } = await supabase.from("checklist_entries").select("id", { count: "exact", head: true }).eq("application_id", applicationId.data)
  if ((count ?? 0) >= 100) return { ok: false, error: "A checklist can have at most 100 entries." }
  const { error } = await supabase.from("checklist_entries").insert({ application_id: applicationId.data, label: label.data, position: (last?.position ?? -1) + 1 })
  if (error) return { ok: false, error: "Could not add the entry. Try again." }
  return load(supabase, applicationId.data)
}

export async function setChecklistEntryDone(rawEntryId: unknown, rawDone: unknown): Promise<ApplicationResult> {
  const entryId = id.safeParse(rawEntryId)
  const done = z.boolean().safeParse(rawDone)
  if (!entryId.success || !done.success) return { ok: false, error: "Unknown checklist entry." }
  const auth = await session()
  if (!auth) return { ok: false, error: SIGNED_OUT }
  const { supabase } = auth

  const { data, error } = await supabase.from("checklist_entries").update({ done: done.data }).eq("id", entryId.data).select("application_id").maybeSingle()
  if (error || !data) return { ok: false, error: "Could not update the entry. Try again." }
  return load(supabase, data.application_id)
}

export async function removeChecklistEntry(rawEntryId: unknown): Promise<ApplicationResult> {
  const entryId = id.safeParse(rawEntryId)
  if (!entryId.success) return { ok: false, error: "Unknown checklist entry." }
  const auth = await session()
  if (!auth) return { ok: false, error: SIGNED_OUT }
  const { supabase } = auth

  const { data, error } = await supabase.from("checklist_entries").delete().eq("id", entryId.data).select("application_id").maybeSingle()
  if (error || !data) return { ok: false, error: "Could not remove the entry. Try again." }
  return load(supabase, data.application_id)
}
