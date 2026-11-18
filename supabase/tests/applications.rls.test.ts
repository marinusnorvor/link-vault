// RLS isolation tests for applications and checklist_entries.
//   npm run test:rls
import type { SupabaseClient } from "@supabase/supabase-js"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { adminClient, anonClient, createSignedInTestUser, deleteTestUser, loadRlsEnv } from "./setup.mjs"

type TestUser = { user: { id: string; email: string }; client: SupabaseClient }

const env = loadRlsEnv()
const admin: SupabaseClient = adminClient(env)
const created: string[] = []
let a: TestUser
let b: TestUser
let itemA: string
let itemB: string
let appA: string
let entryA: string

async function newItem(user: TestUser, path: string) {
  const { data, error } = await user.client.from("items").insert({ url: `https://example.com/${path}`, url_normalized: `https://example.com/${path}`, title: path, type: "opportunity" }).select("id").single()
  if (error) throw error
  return data.id as string
}

beforeAll(async () => {
  a = await createSignedInTestUser(env, admin)
  created.push(a.user.id)
  b = await createSignedInTestUser(env, admin)
  created.push(b.user.id)
  itemA = await newItem(a, "a-opp")
  itemB = await newItem(b, "b-opp")

  const app = await a.client.from("applications").insert({ item_id: itemA, deadline: "2026-12-31T22:59:00Z" }).select("id, owner_id, status").single()
  if (app.error) throw app.error
  expect(app.data).toMatchObject({ owner_id: a.user.id, status: "preparing" })
  appA = app.data.id

  const entry = await a.client.from("checklist_entries").insert({ application_id: appA, label: "Write essay", position: 0 }).select("id").single()
  if (entry.error) throw entry.error
  entryA = entry.data.id
})

afterAll(async () => {
  for (const id of created) await deleteTestUser(admin, id)
})

const asAdmin = async (table: string, id: string) => (await admin.from(table).select("*").eq("id", id).maybeSingle()).data

describe("applications", () => {
  it("only the owner can see the application", async () => {
    expect((await a.client.from("applications").select("id")).data).toEqual([{ id: appA }])
    expect((await b.client.from("applications").select("id")).data).toEqual([])
    expect((await anonClient(env).from("applications").select("id")).data ?? []).toEqual([])
  })

  it("nobody can attach an application to another user's item", async () => {
    expect((await b.client.from("applications").insert({ item_id: itemA })).error?.code).toBe("42501")
    expect((await a.client.from("applications").insert({ item_id: itemB })).error?.code).toBe("42501")
    expect((await b.client.from("applications").insert({ item_id: itemB, owner_id: a.user.id })).error?.code).toBe("42501")
  })

  it("one application per item", async () => {
    expect((await a.client.from("applications").insert({ item_id: itemA })).error?.code).toBe("23505")
  })

  it("another user cannot update or delete it", async () => {
    const before = await asAdmin("applications", appA)
    expect((await b.client.from("applications").update({ status: "rejected" }).eq("id", appA).select()).data ?? []).toEqual([])
    expect((await b.client.from("applications").delete().eq("id", appA).select()).data ?? []).toEqual([])
    expect(await asAdmin("applications", appA)).toEqual(before)
  })

  it("the owner cannot move it to another item or user", async () => {
    expect((await a.client.from("applications").update({ item_id: itemB }).eq("id", appA)).error?.code).toBe("42501")
    expect((await a.client.from("applications").update({ owner_id: b.user.id }).eq("id", appA)).error?.code).toBe("42501")
  })

  it("the owner can update status, dates and notes", async () => {
    const res = await a.client.from("applications").update({ status: "applied", applied_on: "2026-11-20", notes: "Sent!" }).eq("id", appA).select("status, applied_on, notes").single()
    expect(res.error).toBeNull()
    expect(res.data).toEqual({ status: "applied", applied_on: "2026-11-20", notes: "Sent!" })
  })
})

describe("checklist_entries", () => {
  it("only the owner can see entries", async () => {
    expect((await a.client.from("checklist_entries").select("id")).data).toEqual([{ id: entryA }])
    expect((await b.client.from("checklist_entries").select("id")).data).toEqual([])
  })

  it("nobody can add entries to another user's application", async () => {
    expect((await b.client.from("checklist_entries").insert({ application_id: appA, label: "x" })).error?.code).toBe("42501")
    expect((await b.client.from("checklist_entries").insert({ application_id: appA, label: "x", owner_id: a.user.id })).error?.code).toBe("42501")
  })

  it("another user cannot tick, rename or delete entries", async () => {
    const before = await asAdmin("checklist_entries", entryA)
    expect((await b.client.from("checklist_entries").update({ done: true }).eq("id", entryA).select()).data ?? []).toEqual([])
    expect((await b.client.from("checklist_entries").delete().eq("id", entryA).select()).data ?? []).toEqual([])
    expect(await asAdmin("checklist_entries", entryA)).toEqual(before)
  })

  it("the owner cannot move an entry to another application", async () => {
    expect((await a.client.from("checklist_entries").update({ application_id: appA }).eq("id", entryA)).error?.code).toBe("42501")
  })

  it("ticking an entry updates the application's last-updated time", async () => {
    const before = (await asAdmin("applications", appA))?.updated_at
    await new Promise((resolve) => setTimeout(resolve, 20))
    const res = await a.client.from("checklist_entries").update({ done: true }).eq("id", entryA).select("done").single()
    expect(res.data?.done).toBe(true)
    const after = (await asAdmin("applications", appA))?.updated_at
    expect(new Date(after).getTime()).toBeGreaterThan(new Date(before).getTime())
  })

  it("deleting the item removes its application and checklist", async () => {
    expect((await a.client.from("items").delete().eq("id", itemA)).error).toBeNull()
    expect(await asAdmin("applications", appA)).toBeNull()
    expect(await asAdmin("checklist_entries", entryA)).toBeNull()
  })
})
