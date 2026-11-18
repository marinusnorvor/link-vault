// RLS isolation tests for profile_entries.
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
let entryA: string

beforeAll(async () => {
  a = await createSignedInTestUser(env, admin)
  created.push(a.user.id)
  b = await createSignedInTestUser(env, admin)
  created.push(b.user.id)
  const { data, error } = await a.client.from("profile_entries").insert({ label: "Short bio", body: "I study things.", category: "Bio" }).select("id, owner_id").single()
  if (error) throw error
  expect(data.owner_id).toBe(a.user.id)
  entryA = data.id
})

afterAll(async () => {
  for (const id of created) await deleteTestUser(admin, id)
})

const asAdmin = async () => (await admin.from("profile_entries").select("*").eq("id", entryA).maybeSingle()).data

describe("profile_entries", () => {
  it("only the owner can read entries", async () => {
    expect((await a.client.from("profile_entries").select("id")).data).toEqual([{ id: entryA }])
    expect((await b.client.from("profile_entries").select("id")).data).toEqual([])
    expect((await anonClient(env).from("profile_entries").select("id")).data ?? []).toEqual([])
  })

  it("nobody can create entries for someone else", async () => {
    expect((await b.client.from("profile_entries").insert({ owner_id: a.user.id, label: "x", body: "y" })).error?.code).toBe("42501")
  })

  it("another user cannot edit or delete an entry", async () => {
    const before = await asAdmin()
    expect((await b.client.from("profile_entries").update({ body: "hacked" }).eq("id", entryA).select()).data ?? []).toEqual([])
    expect((await b.client.from("profile_entries").delete().eq("id", entryA).select()).data ?? []).toEqual([])
    expect(await asAdmin()).toEqual(before)
  })

  it("the owner cannot hand an entry to someone else", async () => {
    expect((await a.client.from("profile_entries").update({ owner_id: b.user.id }).eq("id", entryA)).error?.code).toBe("42501")
  })

  it("the owner can edit and delete, and empty text is refused", async () => {
    expect((await a.client.from("profile_entries").update({ label: "" }).eq("id", entryA)).error?.code).toBe("23514")
    const edited = await a.client.from("profile_entries").update({ body: "Updated" }).eq("id", entryA).select("body").single()
    expect(edited.data?.body).toBe("Updated")
    expect((await a.client.from("profile_entries").delete().eq("id", entryA)).error).toBeNull()
    expect(await asAdmin()).toBeNull()
  })
})
