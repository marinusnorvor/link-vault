// Invite redemption against the real project: creates real (temporary) accounts with
// rls-test-<random>@example.com emails, which the cleanup deletes.
//   npm run test:rls
import type { SupabaseClient } from "@supabase/supabase-js"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { generateInviteToken } from "@/lib/invites/token"
import { INVITE_UNAVAILABLE, redeemInviteCore } from "@/lib/invites/redeem"
import type { Supabase } from "@/lib/items/mutations"
import { isRlsTestEmail, newRlsTestEmail } from "./guard.mjs"
import { adminClient, createSignedInTestUser, deleteTestUser, loadRlsEnv } from "./setup.mjs"

type TestUser = { user: { id: string; email: string }; client: SupabaseClient }

const env = loadRlsEnv()
const admin: SupabaseClient = adminClient(env)
const created: string[] = []
let inviter: TestUser

async function newInvite() {
  const { token, hash } = generateInviteToken()
  const { data, error } = await inviter.client.from("invites").insert({ token_hash: hash }).select("id").single()
  if (error) throw error
  return { token, id: data.id as string }
}

const redeem = (token: unknown, email = newRlsTestEmail(), name = "Invited Friend", password = "correct horse battery") =>
  redeemInviteCore(admin as unknown as Supabase, token, { name, email, password })

beforeAll(async () => {
  inviter = await createSignedInTestUser(env, admin)
  created.push(inviter.user.id)
})

afterAll(async () => {
  for (const id of created) await deleteTestUser(admin, id)
})

describe("redeemInviteCore", () => {
  it("creates a confirmed account with a profile, and marks the invite used by that account", async () => {
    const invite = await newInvite()
    const email = newRlsTestEmail()
    const result = await redeem(invite.token, email.toUpperCase(), "  Invited Friend ")
    expect(result.ok).toBe(true)
    if (!result.ok) return
    created.push(result.userId)
    expect(isRlsTestEmail(result.email)).toBe(true)
    const { data: user } = await admin.auth.admin.getUserById(result.userId)
    expect(user.user?.email_confirmed_at).toBeTruthy()
    const { data: profile } = await admin.from("profiles").select("email, display_name").eq("id", result.userId).single()
    expect(profile).toEqual({ email, display_name: "Invited Friend" })
    const { data: row } = await admin.from("invites").select("status, used_by").eq("id", invite.id).single()
    expect(row).toEqual({ status: "used", used_by: result.userId })
  })

  it("the same link cannot be used twice", async () => {
    const invite = await newInvite()
    const first = await redeem(invite.token)
    if (first.ok) created.push(first.userId)
    expect(first.ok).toBe(true)
    expect(await redeem(invite.token)).toEqual({ ok: false, error: INVITE_UNAVAILABLE })
  })

  it("only one of two simultaneous signups with the same link succeeds", async () => {
    const invite = await newInvite()
    const results = await Promise.all([redeem(invite.token), redeem(invite.token)])
    for (const result of results) if (result.ok) created.push(result.userId)
    expect(results.filter((result) => result.ok)).toHaveLength(1)
  })

  it("an existing email gives the invite back, so it still works", async () => {
    const invite = await newInvite()
    expect(await redeem(invite.token, inviter.user.email)).toMatchObject({ ok: false, error: expect.stringContaining("already exists") })
    const { data } = await admin.from("invites").select("status").eq("id", invite.id).single()
    expect(data?.status).toBe("unused")
    const retry = await redeem(invite.token)
    if (retry.ok) created.push(retry.userId)
    expect(retry.ok).toBe(true)
  })

  it("expired, revoked, unknown and malformed links are refused", async () => {
    const expired = await newInvite()
    await admin.from("invites").update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq("id", expired.id)
    expect(await redeem(expired.token)).toEqual({ ok: false, error: INVITE_UNAVAILABLE })
    const revoked = await newInvite()
    await inviter.client.from("invites").update({ status: "revoked" }).eq("id", revoked.id)
    expect(await redeem(revoked.token)).toEqual({ ok: false, error: INVITE_UNAVAILABLE })
    expect(await redeem(generateInviteToken().token)).toEqual({ ok: false, error: INVITE_UNAVAILABLE })
    expect(await redeem("../../etc")).toEqual({ ok: false, error: INVITE_UNAVAILABLE })
  })

  it("validates the form before touching the invite", async () => {
    const invite = await newInvite()
    expect(await redeem(invite.token, newRlsTestEmail(), "Friend", "short")).toMatchObject({ ok: false, error: "Use at least 8 characters." })
    expect(await redeem(invite.token, "not-an-email")).toMatchObject({ ok: false })
    const { data } = await admin.from("invites").select("status").eq("id", invite.id).single()
    expect(data?.status).toBe("unused")
  })
})
