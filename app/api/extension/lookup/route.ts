// Extension API: is this URL already in the user's library? (the popup's "Already saved" state)
import { z } from "zod"
import { findByNormalizedUrl } from "@/lib/items/mutations"
import { clientForRequest } from "@/lib/supabase/bearer"
import { normalizeUrl } from "@/lib/url/normalize"
import { json, unauthorized } from "../respond"

const query = z.string().trim().min(1).max(2048)

export async function GET(request: Request) {
  const auth = await clientForRequest(request)
  if (!auth) return unauthorized()
  const url = query.safeParse(new URL(request.url).searchParams.get("url"))
  const normalized = url.success ? normalizeUrl(url.data) : null
  if (!normalized) return json({ ok: true, saved: false })
  const existing = await findByNormalizedUrl(auth.supabase, normalized)
  return json({ ok: true, saved: Boolean(existing), item: existing ?? null })
}
