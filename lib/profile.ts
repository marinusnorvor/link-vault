// Server-only: loads the signed-in user's profile row.
import { createClient } from "@/lib/supabase/server"
import type { CurrentProfile } from "@/lib/profile-display"

// Returns null when nobody is signed in. Throws if the profile cannot be read, so the
// error page shows instead of a redirect loop (the proxy sends signed-in users away from /login).
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (typeof userId !== "string") return null

  // Row-level security already limits this to the user's own row; the filter just makes it explicit.
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, display_name, username, timezone, email_reminders")
    .eq("id", userId)
    .maybeSingle()
  if (error) throw new Error("Could not load your profile.")
  if (!data) throw new Error("Your profile is missing.")

  return {
    id: data.id,
    email: data.email ?? "",
    displayName: data.display_name,
    username: data.username,
    timezone: data.timezone,
    emailReminders: data.email_reminders,
  }
}
