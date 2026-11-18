// Supabase client for API routes called by the browser extension. The extension sends the user's
// access token as "Authorization: Bearer <token>"; this client acts as that user, so row-level
// security applies exactly as in the web app. No cookies are involved.
import { createClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import { supabasePublishableKey, supabaseUrl } from "./env"

export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? ""
  const match = /^Bearer ([A-Za-z0-9._-]{20,4096})$/.exec(header.trim())
  return match ? match[1] : null
}

// Returns a client acting as the token's user, or null if the token is missing or invalid.
export async function clientForRequest(request: Request) {
  const token = bearerToken(request)
  if (!token) return null
  const supabase = createClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  // getClaims verifies the token's signature and expiry.
  const { data, error } = await supabase.auth.getClaims(token)
  const userId = data?.claims?.sub
  if (error || typeof userId !== "string") return null
  return { supabase, userId }
}
