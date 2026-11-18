// RLS tests for invites and shares, plus the invite claim edge cases (reused, expired, revoked,
// simultaneous redemption).
//   npm run test:rls
import { createHash, randomBytes } from "node:crypto"
import type { SupabaseClient } from "@supabase/supabase-js"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { adminClient, anonClient, createSignedInTestUser, deleteTestUser, loadRlsEnv } from "./setup.mjs"

type TestUser = { user: { id: string; email: string }; client: SupabaseClient }

const env = loadRlsEnv()
const admin: SupabaseClient = adminClient(env)
const created: string[] = []
let a: TestUser
let b: TestUser
let c: TestUser

const newHash = () => createHash("sha256").update(randomBytes(32)).digest("hex")

async function createInvite(user: TestUser, hash = newHash()) {
  const { data, error } = await user.client.from("invites").insert({ token_hash: hash }).select("id, status, expires_at, created_by").single()
  if (error) throw error
  return { ...data, hash }
}

beforeAll(async () => {
  a = await createSignedInTestUser(env, admin)
  created.push(a.user.id)
  b = await createSignedInTestUser(env, admin)
  created.push(b.user.id)
  c = await createSignedInTestUser(env, admin)
  created.push(c.user.id)
})

afterAll(async () => {
  for (const id of created) await deleteTestUser(admin, id)
})

describe("invites", () => {
  it("a user creates invites for themselves with a 7-day expiry", async () => {
    const invite = await createInvite(a)
    expect(invite.created_by).toBe(a.user.id)
    expect(invite.status).toBe("unused")
    const days = (new Date(invite.expires_at).getTime() - Date.now()) / 86_400_000
    expect(days).toBeGreaterThan(6.9)
    expect(days).toBeLessThanOrEqual(7.01)
  })

  it("nobody can create an invite for someone else, choose the expiry, or create a used one", async () => {
    expect((await b.client.from("invites").insert({ token_hash: newHash(), created_by: a.user.id })).error?.code).toBe("42501")
    expect((await a.client.from("invites").insert({ token_hash: newHash(), expires_at: "2099-01-01T00:00:00Z" })).error?.code).toBe("42501")
    expect((await a.client.from("invites").insert({ token_hash: newHash(), status: "used" })).error?.code).toBe("42501")
    expect((await a.client.from("invites").insert({ token_hash: "not-a-hash" })).error?.code).toBe("23514")
  })

  it("only the creator sees their invites", async () => {
    const invite = await createInvite(a)
    expect((await b.client.from("invites").select("id").eq("id", invite.id)).data).toEqual([])
    expect((await anonClient(env).from("invites").select("id")).data ?? []).toEqual([])
  })

  it("the creator can revoke an unused invite, and nothing else", async () => {
    const invite = await createInvite(a)
    expect((await b.client.from("invites").update({ status: "revoked" }).eq("id", invite.id).select()).data ?? []).toEqual([])
    expect((await a.client.from("invites").update({ status: "used" }).eq("id", invite.id)).error?.code).toBe("42501")
    expect((await a.client.from("invites").update({ used_by: a.user.id }).eq("id", invite.id)).error?.code).toBe("42501")
    const revoked = await a.client.from("invites").update({ status: "revoked" }).eq("id", invite.id).select("status").single()
    expect(revoked.data?.status).toBe("revoked")
    // A revoked invite cannot be "un-revoked".
    expect((await a.client.from("invites").update({ status: "unused" }).eq("id", invite.id).select()).data ?? []).toEqual([])
  })

  it("users cannot call the redemption functions", async () => {
    const invite = await createInvite(a)
    expect((await b.client.rpc("claim_invite", { p_token_hash: invite.hash })).error).not.toBeNull()
    expect((await anonClient(env).rpc("claim_invite", { p_token_hash: invite.hash })).error).not.toBeNull()
    expect((await b.client.rpc("complete_invite", { p_id: invite.id, p_user: b.user.id })).error).not.toBeNull()
  })
})

describe("invite redemption (server only)", () => {
  const claim = async (hash: string) => (await admin.rpc("claim_invite", { p_token_hash: hash })).data as string | null

  it("an invite can be claimed once; a second claim fails", async () => {
    const invite = await createInvite(a)
    expect(await claim(invite.hash)).toBe(invite.id)
    expect(await claim(invite.hash)).toBeNull()
  })

  it("only one of several simultaneous redemptions wins", async () => {
    const invite = await createInvite(a)
    const results = await Promise.all(Array.from({ length: 5 }, () => claim(invite.hash)))
    expect(results.filter((id) => id === invite.id)).toHaveLength(1)
    expect(results.filter((id) => id === null)).toHaveLength(4)
  })

  it("expired and revoked invites cannot be claimed", async () => {
    const expired = await createInvite(a)
    await admin.from("invites").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("id", expired.id)
    expect(await claim(expired.hash)).toBeNull()
    const revoked = await createInvite(a)
    await a.client.from("invites").update({ status: "revoked" }).eq("id", revoked.id)
    expect(await claim(revoked.hash)).toBeNull()
  })

  it("a failed signup releases the claim; a completed one keeps the invite used", async () => {
    const invite = await createInvite(a)
    expect(await claim(invite.hash)).toBe(invite.id)
    await admin.rpc("release_invite", { p_id: invite.id })
    expect(await claim(invite.hash)).toBe(invite.id)
    await admin.rpc("complete_invite", { p_id: invite.id, p_user: c.user.id })
    await admin.rpc("release_invite", { p_id: invite.id }) // no effect once someone is attached
    const { data } = await a.client.from("invites").select("status, used_by").eq("id", invite.id).single()
    expect(data).toEqual({ status: "used", used_by: c.user.id })
    expect(await claim(invite.hash)).toBeNull()
  })
})

describe("shares", () => {
  const snapshot = { url: "https://example.com/shared", title: "Shared link", type: "article" }
  let shareId: string

  it("a user sends a share as themselves", async () => {
    const res = await a.client.from("shares").insert({ recipient_id: b.user.id, snapshot, message: "Look!" }).select("id, sender_id, status").single()
    expect(res.error).toBeNull()
    expect(res.data).toMatchObject({ sender_id: a.user.id, status: "pending" })
    shareId = res.data!.id
  })

  it("nobody can send as someone else, pre-accept a share, or share with themselves", async () => {
    expect((await c.client.from("shares").insert({ sender_id: a.user.id, recipient_id: b.user.id, snapshot })).error?.code).toBe("42501")
    expect((await a.client.from("shares").insert({ recipient_id: b.user.id, snapshot, status: "accepted" })).error?.code).toBe("42501")
    expect((await a.client.from("shares").insert({ recipient_id: a.user.id, snapshot })).error?.code).toBe("23514")
  })

  it("sender and recipient see the share; others do not", async () => {
    expect((await a.client.from("shares").select("id").eq("id", shareId)).data).toEqual([{ id: shareId }])
    expect((await b.client.from("shares").select("id").eq("id", shareId)).data).toEqual([{ id: shareId }])
    expect((await c.client.from("shares").select("id").eq("id", shareId)).data).toEqual([])
    expect((await anonClient(env).from("shares").select("id")).data ?? []).toEqual([])
  })

  it("the recipient cannot read the sender's items through the share", async () => {
    const item = await a.client.from("items").insert({ url: "https://example.com/private-a", url_normalized: "https://example.com/private-a", title: "A's private" }).select("id").single()
    expect((await b.client.from("items").select("id").eq("id", item.data!.id)).data).toEqual([])
  })

  it("only the recipient can respond, only with status and time, and not back to pending", async () => {
    expect((await a.client.from("shares").update({ status: "accepted" }).eq("id", shareId).select()).data ?? []).toEqual([])
    expect((await c.client.from("shares").update({ status: "declined" }).eq("id", shareId).select()).data ?? []).toEqual([])
    expect((await b.client.from("shares").update({ snapshot: { url: "https://evil.example" } }).eq("id", shareId)).error?.code).toBe("42501")
    expect((await b.client.from("shares").update({ status: "pending" }).eq("id", shareId)).error?.code).toBe("42501")
    const declined = await b.client.from("shares").update({ status: "declined", responded_at: new Date().toISOString() }).eq("id", shareId).select("status").single()
    expect(declined.data?.status).toBe("declined")
  })

  it("nobody can delete shares", async () => {
    expect((await a.client.from("shares").delete().eq("id", shareId)).error?.code).toBe("42501")
    expect((await b.client.from("shares").delete().eq("id", shareId)).error?.code).toBe("42501")
  })
})
