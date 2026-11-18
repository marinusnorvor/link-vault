// Extension API: list recent items (Library tab) and save the current page (Save tab).
// Authenticated with the user's access token; RLS applies. Input is validated with the same zod
// schema as the web app (lib/items/schema.ts).
import { insertItem, loadItem } from "@/lib/items/mutations"
import { applyReminder } from "@/lib/items/reminders"
import { clientForRequest } from "@/lib/supabase/bearer"
import { ITEM_SELECT, itemFromRow } from "@/lib/types"
import { json, unauthorized } from "../respond"

const LIST_LIMIT = 200

export async function GET(request: Request) {
  const auth = await clientForRequest(request)
  if (!auth) return unauthorized()
  const { data, error } = await auth.supabase.from("items").select(ITEM_SELECT).order("created_at", { ascending: false }).limit(LIST_LIMIT)
  if (error) return json({ ok: false, error: "Could not load your library." }, 500)
  return json({ ok: true, items: data.map(itemFromRow) })
}

export async function POST(request: Request) {
  const auth = await clientForRequest(request)
  if (!auth) return unauthorized()
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ ok: false, error: "Send the link as JSON." }, 400)
  }
  const result = await insertItem(auth.supabase, body, "extension")
  if (!result.ok) return json(result, result.duplicate ? 409 : 400)

  // Optional reminder ({ date, time } in the user's timezone). The link is saved either way.
  const reminder = body && typeof body === "object" ? (body as { reminder?: unknown }).reminder : undefined
  if (reminder !== undefined && reminder !== null) {
    const set = await applyReminder(auth.supabase, auth.userId, result.item.id, reminder)
    if (!set.ok) return json({ ...result, reminderError: set.error }, 201)
    const item = await loadItem(auth.supabase, result.item.id)
    if (item) return json({ ok: true, item }, 201)
  }
  return json(result, 201)
}
