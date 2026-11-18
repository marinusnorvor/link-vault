// RLS tests for reminders, profiles.email_reminders and the claim/release functions.
// Claims are always scoped to the test user (p_owner), so real reminders are never touched.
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
let reminderA: string

const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString()

async function newItem(user: TestUser, path: string) {
  const { data, error } = await user.client.from("items").insert({ url: `https://example.com/${path}`, url_normalized: `https://example.com/${path}`, title: `Remind ${path}` }).select("id").single()
  if (error) throw error
  return data.id as string
}

const claim = (owner: string, client: SupabaseClient = admin) => client.rpc("claim_due_reminders", { p_limit: 50, p_owner: owner })

beforeAll(async () => {
  a = await createSignedInTestUser(env, admin)
  created.push(a.user.id)
  b = await createSignedInTestUser(env, admin)
  created.push(b.user.id)
  itemA = await newItem(a, "a")
  itemB = await newItem(b, "b")
  const { data, error } = await a.client.from("reminders").insert({ item_id: itemA, remind_at: minutesFromNow(60) }).select("id, owner_id").single()
  if (error) throw error
  expect(data.owner_id).toBe(a.user.id)
  reminderA = data.id
})

afterAll(async () => {
  for (const id of created) await deleteTestUser(admin, id)
})

const reminderAsAdmin = async (id: string) => (await admin.from("reminders").select("*").eq("id", id).maybeSingle()).data

describe("reminders", () => {
  it("only the owner can see a reminder", async () => {
    expect((await a.client.from("reminders").select("id")).data).toEqual([{ id: reminderA }])
    expect((await b.client.from("reminders").select("id")).data).toEqual([])
    expect((await anonClient(env).from("reminders").select("id")).data ?? []).toEqual([])
  })

  it("nobody can set a reminder on another user's item", async () => {
    expect((await b.client.from("reminders").insert({ item_id: itemA, remind_at: minutesFromNow(5) })).error?.code).toBe("42501")
    expect((await a.client.from("reminders").insert({ item_id: itemB, remind_at: minutesFromNow(5) })).error?.code).toBe("42501")
  })

  it("one reminder per item", async () => {
    expect((await a.client.from("reminders").insert({ item_id: itemA, remind_at: minutesFromNow(5) })).error?.code).toBe("23505")
  })

  it("another user cannot move or delete it", async () => {
    const before = await reminderAsAdmin(reminderA)
    expect((await b.client.from("reminders").update({ remind_at: minutesFromNow(1) }).eq("id", reminderA).select()).data ?? []).toEqual([])
    expect((await b.client.from("reminders").delete().eq("id", reminderA).select()).data ?? []).toEqual([])
    expect(await reminderAsAdmin(reminderA)).toEqual(before)
  })

  it("users cannot mark reminders as sent or move them to another item", async () => {
    expect((await a.client.from("reminders").update({ sent_at: new Date().toISOString() }).eq("id", reminderA)).error?.code).toBe("42501")
    expect((await a.client.from("reminders").update({ item_id: itemB }).eq("id", reminderA)).error?.code).toBe("42501")
  })

  it("moving a sent reminder to a new time makes it due again", async () => {
    await admin.from("reminders").update({ sent_at: new Date().toISOString() }).eq("id", reminderA)
    const res = await a.client.from("reminders").update({ remind_at: minutesFromNow(30) }).eq("id", reminderA).select("sent_at").single()
    expect(res.error).toBeNull()
    expect(res.data?.sent_at).toBeNull()
  })
})

describe("profiles.email_reminders", () => {
  it("users can turn their own reminder emails off, but not someone else's", async () => {
    expect((await a.client.from("profiles").update({ email_reminders: false }).eq("id", a.user.id).select("email_reminders").single()).data).toEqual({ email_reminders: false })
    expect((await b.client.from("profiles").update({ email_reminders: false }).eq("id", a.user.id).select()).data ?? []).toEqual([])
    const { data } = await admin.from("profiles").select("email_reminders").eq("id", b.user.id).single()
    expect(data?.email_reminders).toBe(true)
  })
})

describe("claim_due_reminders and release_reminder", () => {
  it("cannot be called by users or visitors", async () => {
    expect((await claim(a.user.id, a.client)).error).not.toBeNull()
    expect((await claim(a.user.id, anonClient(env))).error).not.toBeNull()
    expect((await a.client.rpc("release_reminder", { p_id: reminderA, p_claimed_at: new Date().toISOString() })).error).not.toBeNull()
  })

  it("claims a due reminder exactly once, even with simultaneous runs", async () => {
    await a.client.from("reminders").update({ remind_at: minutesFromNow(-1) }).eq("id", reminderA)
    const runs = await Promise.all([claim(a.user.id), claim(a.user.id), claim(a.user.id)])
    for (const run of runs) expect(run.error).toBeNull()
    const claimed = runs.flatMap((run) => run.data ?? []).filter((row) => row.reminder_id === reminderA)
    expect(claimed).toHaveLength(1)
    expect(claimed[0]).toMatchObject({ email: a.user.email, title: "Remind a", email_reminders: false })
    // Already claimed: a later run does not return it again.
    expect(((await claim(a.user.id)).data ?? []).some((row: { reminder_id: string }) => row.reminder_id === reminderA)).toBe(false)
  })

  it("release gives back only that exact claim, and the next run retries", async () => {
    const row = await reminderAsAdmin(reminderA)
    expect(row?.sent_at).not.toBeNull()
    await admin.rpc("release_reminder", { p_id: reminderA, p_claimed_at: "2000-01-01T00:00:00Z" })
    expect((await reminderAsAdmin(reminderA))?.sent_at).not.toBeNull()
    await admin.rpc("release_reminder", { p_id: reminderA, p_claimed_at: row!.sent_at })
    expect((await reminderAsAdmin(reminderA))?.sent_at).toBeNull()
    expect(((await claim(a.user.id)).data ?? []).map((r: { reminder_id: string }) => r.reminder_id)).toEqual([reminderA])
  })

  it("ignores reminders that are not due yet or more than a day overdue", async () => {
    await a.client.from("reminders").update({ remind_at: minutesFromNow(10) }).eq("id", reminderA)
    expect((await claim(a.user.id)).data).toEqual([])
    await a.client.from("reminders").update({ remind_at: minutesFromNow(-60 * 25) }).eq("id", reminderA)
    expect((await claim(a.user.id)).data).toEqual([])
  })

  it("deleting the item deletes its reminder", async () => {
    await a.client.from("items").delete().eq("id", itemA)
    expect(await reminderAsAdmin(reminderA)).toBeNull()
  })
})
