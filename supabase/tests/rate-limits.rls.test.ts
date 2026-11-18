// RLS tests for rate_limits and consume_rate_limit().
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

// A one-day window keeps the counts stable for the length of the test run.
const consume = (user: TestUser, limit = 3, bucket = "metadata") =>
  user.client.rpc("consume_rate_limit", { p_bucket: bucket, p_limit: limit, p_window_seconds: 86400 })

beforeAll(async () => {
  a = await createSignedInTestUser(env, admin)
  created.push(a.user.id)
  b = await createSignedInTestUser(env, admin)
  created.push(b.user.id)
})

afterAll(async () => {
  for (const id of created) await deleteTestUser(admin, id)
})

describe("consume_rate_limit", () => {
  it("allows requests up to the limit, then refuses", async () => {
    const results = []
    for (let i = 0; i < 4; i++) results.push((await consume(a)).data)
    expect(results).toEqual([true, true, true, false])
  })

  it("counts each user separately", async () => {
    expect((await consume(b)).data).toBe(true)
  })

  it("rejects unknown buckets and unreasonable limits", async () => {
    expect((await consume(a, 3, "anything")).error?.code).toBe("22023")
    expect((await consume(a, 0)).error?.code).toBe("22023")
    expect((await consume(a, 100000)).error?.code).toBe("22023")
  })

  it("cannot be called by signed-out visitors", async () => {
    const res = await anonClient(env).rpc("consume_rate_limit", { p_bucket: "metadata", p_limit: 3, p_window_seconds: 60 })
    expect(res.error).not.toBeNull()
  })
})

describe("rate_limits table", () => {
  it("users see only their own counters", async () => {
    const own = await a.client.from("rate_limits").select("owner_id, bucket, hits")
    expect(own.data).toEqual([{ owner_id: a.user.id, bucket: "metadata", hits: 4 }])
    const other = await b.client.from("rate_limits").select("owner_id")
    expect(other.data?.every((row) => row.owner_id === b.user.id)).toBe(true)
    expect((await anonClient(env).from("rate_limits").select("id")).data ?? []).toEqual([])
  })

  it("users cannot reset, delete or forge counters", async () => {
    const update = await a.client.from("rate_limits").update({ hits: 0 }).eq("owner_id", a.user.id)
    expect(update.error?.code).toBe("42501")
    const del = await a.client.from("rate_limits").delete().eq("owner_id", a.user.id)
    expect(del.error?.code).toBe("42501")
    const insert = await a.client.from("rate_limits").insert({ owner_id: b.user.id, bucket: "metadata", window_start: new Date().toISOString(), hits: 999 })
    expect(insert.error?.code).toBe("42501")
    const { data } = await admin.from("rate_limits").select("hits").eq("owner_id", a.user.id).single()
    expect(data?.hits).toBe(4)
  })
})
