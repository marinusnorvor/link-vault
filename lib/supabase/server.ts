import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import type { Database } from "@/lib/database.types"
import { supabasePublishableKey, supabaseUrl } from "./env"

// Supabase client for server code: Server Components, Server Actions and Route Handlers.
// It acts as the signed-in user (read from the request cookies), so row-level security applies.
// Create a new one per request; never share it between requests.
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient<Database>(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Server Components cannot set cookies. That is fine: the proxy refreshes the
          // session cookie on every request before the page renders.
        }
      },
    },
  })
}
