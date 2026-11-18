// RLS isolation tests for public.profiles. Runs against the real Supabase project:
//   npm run test:rls
// Creates two temporary users (rls-test-<random>@example.com) and deletes them afterwards.
import { randomUUID } from "node:crypto"
import type { SupabaseClient } from "@supabase/supabase-js"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { adminClient, anonClient, createSignedInTestUser, deleteTestUser, loadRlsEnv } from "./setup.mjs"

type TestUser = { user: { id: string; email: string }; client: SupabaseClient }

const env = loadRlsEnv()
const admin: SupabaseClient = adminClient(env)
const created: string[] = []
let a: TestUser
let b: TestUser

beforeAll(async () => {
  a = await createSignedInTestUser(env, admin)
  created.push(a.user.id)
  b = await createSignedInTestUser(env, admin)
  created.push(b.user.id)
})

afterAll(async () => {
  // Runs even when tests fail. Each delete re-checks the email pattern first.
  for (const id of created) await deleteTestUser(admin, id)
})

async function profileAsAdmin(id: string) {
  const { data, error } = await admin.from("profiles").select("*").eq("id", id).single()
  if (error) throw error
  return data
}

describe("profiles: trigger", () => {
  it("creates a profile row with the user's email for each new user", async () => {
    const profile = await profileAsAdmin(a.user.id)
    expect(profile.email).toBe(a.user.email)
    expect(profile.timezone).toBe("UTC")
  })
})

describe("profiles: reading", () => {
  it("a user sees only their own profile", async () => {
    const { data, error } = await a.client.from("profiles").select("id")
    expect(error).toBeNull()
    expect(data).toEqual([{ id: a.user.id }])
  })

  it("a user cannot read another user's profile, even by id", async () => {
    const { data, error } = await a.client.from("profiles").select("id").eq("id", b.user.id)
    expect(error).toBeNull()
    expect(data).toEqual([])
  })

  it("a signed-out visitor sees nothing", async () => {
    const { data } = await anonClient(env).from("profiles").select("id")
    expect(data ?? []).toEqual([])
  })
})

describe("profiles: writing", () => {
  it("a user can update their own name and timezone", async () => {
    const { data, error } = await a.client
      .from("profiles")
      .update({ display_name: "Test A", timezone: "Europe/Amsterdam" })
      .eq("id", a.user.id)
      .select("display_name, timezone")
    expect(error).toBeNull()
    expect(data).toEqual([{ display_name: "Test A", timezone: "Europe/Amsterdam" }])
  })

  it("a user cannot update another user's profile", async () => {
    const before = await profileAsAdmin(b.user.id)
    const { data } = await a.client.from("profiles").update({ display_name: "hacked" }).eq("id", b.user.id).select()
    expect(data ?? []).toEqual([])
    expect(await profileAsAdmin(b.user.id)).toEqual(before)
  })

  it("a user cannot change their own email or id", async () => {
    const email = await a.client.from("profiles").update({ email: b.user.email }).eq("id", a.user.id)
    expect(email.error?.code).toBe("42501")
    const id = await a.client.from("profiles").update({ id: randomUUID() }).eq("id", a.user.id)
    expect(id.error?.code).toBe("42501")
    const profile = await profileAsAdmin(a.user.id)
    expect(profile.email).toBe(a.user.email)
  })

  it("a user cannot insert or delete profiles", async () => {
    const insert = await a.client.from("profiles").insert({ id: randomUUID() })
    expect(insert.error?.code).toBe("42501")
    const del = await a.client.from("profiles").delete().eq("id", a.user.id)
    expect(del.error?.code).toBe("42501")
    expect((await profileAsAdmin(a.user.id)).id).toBe(a.user.id)
  })

  it("a signed-out visitor cannot update anything", async () => {
    const before = await profileAsAdmin(a.user.id)
    const { data } = await anonClient(env).from("profiles").update({ display_name: "anon" }).eq("id", a.user.id).select()
    expect(data ?? []).toEqual([])
    expect(await profileAsAdmin(a.user.id)).toEqual(before)
  })

  it("usernames must be 3-30 lowercase letters, digits or _", async () => {
    const bad = await a.client.from("profiles").update({ username: "Bad Name" }).eq("id", a.user.id)
    expect(bad.error?.code).toBe("23514")
    const good = await a.client.from("profiles").update({ username: "test_a_ok" }).eq("id", a.user.id)
    expect(good.error).toBeNull()
  })
})
