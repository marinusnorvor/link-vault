// Sign-in for the popup: the same Supabase account as the web app. The session lives in
// chrome.storage.local (only this extension can read it) and is refreshed when it expires.
// Only the project URL and the publishable key are bundled; both are public by design.
import { createClient, type SupportedStorage } from "@supabase/supabase-js"

const chromeStorage: SupportedStorage = {
  async getItem(key) {
    const stored = await chrome.storage.local.get(key)
    const value = stored[key]
    return typeof value === "string" ? value : null
  },
  async setItem(key, value) {
    await chrome.storage.local.set({ [key]: value })
  },
  async removeItem(key) {
    await chrome.storage.local.remove(key)
  },
}

export const supabase = createClient(import.meta.env.NEXT_PUBLIC_SUPABASE_URL, import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
  auth: { storage: chromeStorage, storageKey: "linkvault-session", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
})

// A valid access token, refreshed first if it has expired; null when signed out.
export async function accessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}

export async function refreshedAccessToken(): Promise<string | null> {
  const { data } = await supabase.auth.refreshSession()
  return data.session?.access_token ?? null
}
