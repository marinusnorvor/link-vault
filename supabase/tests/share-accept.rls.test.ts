// Share acceptance against the real database: idempotent (double click, simultaneous accepts),
// keeps the recipient's own item when the URL is already saved, and validates snapshots.
//   npm run test:rls
import type { SupabaseClient } from "@supabase/supabase-js"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { acceptShareCore } from "@/lib/shares/accept"
import type { Supabase } from "@/lib/items/mutations"
import { adminClient, createSignedInTestUser, deleteTestUser, loadRlsEnv } from "./setup.mjs"

type TestUser = { user: { id: string; email: string }; client: SupabaseClient }

const env = loadRlsEnv()
const admin: SupabaseClient = adminClient(env)
const created: string[] = []
let sender: TestUser
let recipient: TestUser

async function share(snapshot: Record<string, unknown>) {
  const { data, error } = await sender.client.from("shares").insert({ recipient_id: recipient.user.id, snapshot, message: "For you" }).select("id").single()
  if (error) throw error
  return data.id as string
}

const accept = (shareId: string) => acceptShareCore(recipient.client as unknown as Supabase, admin as unknown as Supabase, recipient.user.id, shareId)
const recipientItems = async (url: string) => (await admin.from("items").select("id, title, source, shared_from, note, owner_id").eq("owner_id", recipient.user.id).eq("url", url)).data ?? []

beforeAll(async () => {
  sender = await createSignedInTestUser(env, admin)
  created.push(sender.user.id)
  recipient = await createSignedInTestUser(env, admin)
  created.push(recipient.user.id)
})

afterAll(async () => {
  for (const id of created) await deleteTestUser(admin, id)
})

describe("acceptShareCore", () => {
  it("creates the recipient's own copy, marked as shared by the sender", async () => {
    const id = await share({ url: "https://example.com/one", title: "One", type: "article", note: "sender's note" })
    const result = await accept(id)
    expect(result).toMatchObject({ ok: true, alreadyInLibrary: false })
    const items = await recipientItems("https://example.com/one")
    expect(items).toEqual([expect.objectContaining({ title: "One", source: "shared", shared_from: sender.user.id, note: "sender's note", owner_id: recipient.user.id })])
    const { data } = await recipient.client.from("shares").select("status, responded_at").eq("id", id).single()
    expect(data?.status).toBe("accepted")
    expect(data?.responded_at).not.toBeNull()
  })

  it("a double click creates only one item", async () => {
    const id = await share({ url: "https://example.com/two", title: "Two", type: "article" })
    const first = await accept(id)
    const second = await accept(id)
    expect(first).toMatchObject({ ok: true, alreadyInLibrary: false })
    expect(second).toMatchObject({ ok: true, alreadyInLibrary: true })
    if (first.ok && second.ok) expect(second.itemId).toBe(first.itemId)
    expect(await recipientItems("https://example.com/two")).toHaveLength(1)
  })

  it("simultaneous accepts create only one item", async () => {
    const id = await share({ url: "https://example.com/three", title: "Three", type: "article" })
    const results = await Promise.all([accept(id), accept(id), accept(id)])
    expect(results.every((result) => result.ok)).toBe(true)
    expect(results.filter((result) => result.ok && !result.alreadyInLibrary)).toHaveLength(1)
    expect(await recipientItems("https://example.com/three")).toHaveLength(1)
  })

  it("keeps the recipient's existing item when the URL is already saved", async () => {
    const own = await recipient.client.from("items").insert({ url: "https://example.com/four", url_normalized: "https://example.com/four", title: "My own title", note: "mine" }).select("id").single()
    const id = await share({ url: "https://EXAMPLE.com/four#x", title: "Sender's title", type: "article" })
    expect(await accept(id)).toEqual({ ok: true, itemId: own.data!.id, alreadyInLibrary: true })
    const { data } = await admin.from("items").select("title, note, source").eq("id", own.data!.id).single()
    expect(data).toEqual({ title: "My own title", note: "mine", source: "manual" })
  })

  it("refuses hostile snapshots and puts the share back to pending", async () => {
    const id = await share({ url: "javascript:alert(1)", title: "Bad", type: "article" })
    expect(await accept(id)).toMatchObject({ ok: false })
    const { data } = await recipient.client.from("shares").select("status").eq("id", id).single()
    expect(data?.status).toBe("pending")
  })

  it("only the recipient can accept, and a declined share stays declined", async () => {
    const id = await share({ url: "https://example.com/five", title: "Five", type: "article" })
    const asSender = await acceptShareCore(sender.client as unknown as Supabase, admin as unknown as Supabase, sender.user.id, id)
    expect(asSender.ok).toBe(false)
    await recipient.client.from("shares").update({ status: "declined", responded_at: new Date().toISOString() }).eq("id", id)
    expect(await accept(id)).toEqual({ ok: false, error: "You declined this share." })
    expect(await recipientItems("https://example.com/five")).toEqual([])
  })
})
