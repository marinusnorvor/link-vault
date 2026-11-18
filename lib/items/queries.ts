// Server-only reads for items. They run as the signed-in user, so RLS limits them to their own rows.
import { createClient } from "@/lib/supabase/server"
import { APPLICATION_SELECT, ITEM_SELECT, applicationFromRow, itemFromRow, profileEntryFromRow, type Application, type Item, type ProfileEntry } from "@/lib/types"

export async function listItems(): Promise<Item[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from("items").select(ITEM_SELECT).order("created_at", { ascending: false })
  if (error) throw new Error("Could not load your library.")
  return data.map(itemFromRow)
}

export async function listApplications(): Promise<Application[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from("applications").select(APPLICATION_SELECT).order("created_at", { ascending: false })
  if (error) throw new Error("Could not load your applications.")
  return data.map(applicationFromRow)
}

export async function listProfileEntries(): Promise<ProfileEntry[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from("profile_entries").select("*").order("created_at", { ascending: false })
  if (error) throw new Error("Could not load your saved answers.")
  return data.map(profileEntryFromRow)
}
