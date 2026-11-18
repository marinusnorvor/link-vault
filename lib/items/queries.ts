// Server-only reads for items. They run as the signed-in user, so RLS limits them to their own rows.
import { createClient } from "@/lib/supabase/server"
import { ITEM_SELECT, itemFromRow, type Item } from "@/lib/types"

export async function listItems(): Promise<Item[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.from("items").select(ITEM_SELECT).order("created_at", { ascending: false })
  if (error) throw new Error("Could not load your library.")
  return data.map(itemFromRow)
}
