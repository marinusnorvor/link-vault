// Calls to the Link Vault app (/api/extension/*) with the user's access token.
import type { ItemInput } from "@/lib/items/schema"
import type { Item } from "@/lib/types"
import { accessToken, refreshedAccessToken, supabase } from "./auth"

export const APP_URL = new URL(import.meta.env.NEXT_PUBLIC_SITE_URL).origin

export class SignedOutError extends Error {}

async function request<T>(path: string, init: RequestInit = {}): Promise<{ status: number; body: T }> {
  const send = (token: string) =>
    fetch(`${APP_URL}/api/extension/${path}`, { ...init, headers: { ...init.headers, authorization: `Bearer ${token}`, "content-type": "application/json" } })
  let token = await accessToken()
  if (!token) throw new SignedOutError()
  let response = await send(token)
  if (response.status === 401) {
    // The token may have just expired: refresh once, then give up and sign out.
    token = await refreshedAccessToken()
    if (!token) throw new SignedOutError()
    response = await send(token)
    if (response.status === 401) {
      await supabase.auth.signOut({ scope: "local" })
      throw new SignedOutError()
    }
  }
  return { status: response.status, body: (await response.json()) as T }
}

export type SaveResult = { ok: true; item: Item; reminderError?: string } | { ok: false; error: string; duplicate?: { id: string; title: string } }

// reminder: date and time on the user's wall clock (their Link Vault timezone), or null.
export async function saveItem(input: ItemInput, reminder: { date: string; time: string } | null = null): Promise<SaveResult> {
  return (await request<SaveResult>("items", { method: "POST", body: JSON.stringify({ ...input, reminder }) })).body
}

export async function listItems(): Promise<Item[]> {
  const { body } = await request<{ ok: boolean; items?: Item[] }>("items")
  return body.items ?? []
}

export async function lookup(url: string): Promise<{ id: string; title: string } | null> {
  const { body } = await request<{ ok: boolean; item?: { id: string; title: string } | null }>(`lookup?url=${encodeURIComponent(url)}`)
  return body.item ?? null
}

export function appLink(itemId?: string): string {
  return itemId ? `${APP_URL}/?item=${encodeURIComponent(itemId)}` : `${APP_URL}/`
}
