// POST /api/metadata { url } -> details read from that page, for the "Add link" dialog.
// Requires a signed-in user, validates input, is rate-limited per user, and fetches through the
// SSRF-guarded fetcher in lib/metadata. Failure is normal: the user fills in what is missing.
import { NextResponse } from "next/server"
import { z } from "zod"
import { FetchRefused, fetchMetadata } from "@/lib/metadata"
import { createClient } from "@/lib/supabase/server"

const bodySchema = z.object({ url: z.string().trim().min(1).max(2048) })

const RATE_LIMIT = 30 // requests
const RATE_WINDOW_SECONDS = 60

function fail(status: number, error: string, reason?: string) {
  return NextResponse.json({ ok: false, error, reason }, { status, headers: { "cache-control": "no-store" } })
}

export async function POST(request: Request) {
  // Only JSON requests: a cross-site form cannot send these without a CORS preflight.
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return fail(415, "Send JSON.")
  }

  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (typeof claims?.claims?.sub !== "string") return fail(401, "Sign in to read link details.")

  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return fail(400, "Send a JSON body with a url.")
  }
  const parsed = bodySchema.safeParse(raw)
  if (!parsed.success) return fail(400, "Send a JSON body with a url.")

  const limit = await supabase.rpc("consume_rate_limit", { p_bucket: "metadata", p_limit: RATE_LIMIT, p_window_seconds: RATE_WINDOW_SECONDS })
  if (limit.error) return fail(503, "Link details are unavailable right now.")
  if (limit.data !== true) return fail(429, "Too many lookups. Wait a minute and try again.")

  try {
    const { url, metadata } = await fetchMetadata(parsed.data.url)
    return NextResponse.json({ ok: true, url, metadata }, { headers: { "cache-control": "no-store" } })
  } catch (error) {
    if (error instanceof FetchRefused) return fail(422, error.message, error.reason)
    return fail(422, "The page could not be read.", "network")
  }
}
