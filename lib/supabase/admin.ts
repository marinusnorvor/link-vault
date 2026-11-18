// Server only: Supabase client with the SECRET key. It bypasses row-level security, so it is used
// only where a flow has no signed-in user or must cross users (the reminder job, password reset,
// invites and share acceptance). Never import this from a client component or the extension;
// "server-only" makes the build fail if that happens.
import "server-only"
import { createClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database.types"
import { supabaseUrl } from "./env"

export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set.")
  return createClient<Database>(supabaseUrl(), key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
