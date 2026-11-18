// RLS isolation tests for items, tags and item_tags (and the set_item_tags function).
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
let tagA: string
let tagB: string

const url = (path: string) => `https://example.com/${path}`

beforeAll(async () => {
  a = await createSignedInTestUser(env, admin)
  created.push(a.user.id)
  b = await createSignedInTestUser(env, admin)
  created.push(b.user.id)

  const item = await a.client.from("items").insert({ url: url("a1"), url_normalized: url("a1"), title: "A's item" }).select("id, owner_id").single()
  if (item.error) throw item.error
  expect(item.data.owner_id).toBe(a.user.id)
  itemA = item.data.id

  const ta = await a.client.from("tags").insert({ name: "research" }).select("id").single()
  if (ta.error) throw ta.error
  tagA = ta.data.id
  const tb = await b.client.from("tags").insert({ name: "secret-b" }).select("id").single()
  if (tb.error) throw tb.error
  tagB = tb.data.id
})

afterAll(async () => {
  for (const id of created) await deleteTestUser(admin, id)
})

async function itemAsAdmin(id: string) {
  const { data, error } = await admin.from("items").select("*").eq("id", id).maybeSingle()
  if (error) throw error
  return data
}

describe("items", () => {
  it("owner sees their item; other users and visitors do not", async () => {
    expect((await a.client.from("items").select("id")).data).toEqual([{ id: itemA }])
    expect((await b.client.from("items").select("id")).data).toEqual([])
    expect((await b.client.from("items").select("id").eq("id", itemA)).data).toEqual([])
    const anon = await anonClient(env).from("items").select("id")
    expect(anon.data ?? []).toEqual([])
  })

  it("nobody can create an item for another user", async () => {
    const res = await b.client.from("items").insert({ owner_id: a.user.id, url: url("x"), url_normalized: url("x"), title: "x" })
    expect(res.error?.code).toBe("42501")
  })

  it("users cannot create items that pretend to come from a share", async () => {
    const shared = await a.client.from("items").insert({ url: url("s"), url_normalized: url("s"), title: "s", source: "shared" })
    expect(shared.error?.code).toBe("42501")
    const from = await a.client.from("items").insert({ url: url("f"), url_normalized: url("f"), title: "f", shared_from: b.user.id })
    expect(from.error?.code).toBe("42501")
  })

  it("another user cannot update or delete the item", async () => {
    const before = await itemAsAdmin(itemA)
    const upd = await b.client.from("items").update({ title: "hacked" }).eq("id", itemA).select()
    expect(upd.data ?? []).toEqual([])
    const del = await b.client.from("items").delete().eq("id", itemA).select()
    expect(del.data ?? []).toEqual([])
    expect(await itemAsAdmin(itemA)).toEqual(before)
  })

  it("the owner cannot move an item to another user or mark it as shared", async () => {
    const owner = await a.client.from("items").update({ owner_id: b.user.id }).eq("id", itemA)
    expect(owner.error?.code).toBe("42501")
    const source = await a.client.from("items").update({ source: "shared" }).eq("id", itemA)
    expect(source.error?.code).toBe("42501")
    expect((await itemAsAdmin(itemA))?.owner_id).toBe(a.user.id)
  })

  it("the owner can update the item, and updated_at moves forward", async () => {
    const before = await itemAsAdmin(itemA)
    const res = await a.client.from("items").update({ title: "Renamed", favorite: true }).eq("id", itemA).select("title, favorite, updated_at").single()
    expect(res.error).toBeNull()
    expect(res.data?.title).toBe("Renamed")
    expect(res.data?.favorite).toBe(true)
    expect(new Date(res.data!.updated_at).getTime()).toBeGreaterThan(new Date(before!.updated_at).getTime())
  })

  it("one URL per user: duplicates are refused, but another user may save the same URL", async () => {
    const dup = await a.client.from("items").insert({ url: url("a1?x"), url_normalized: url("a1"), title: "dup" })
    expect(dup.error?.code).toBe("23505")
    const other = await b.client.from("items").insert({ url: url("a1"), url_normalized: url("a1"), title: "B's copy" }).select("id").single()
    expect(other.error).toBeNull()
  })

  it("only http and https links are accepted", async () => {
    const js = await a.client.from("items").insert({ url: "javascript:alert(1)", url_normalized: "javascript:alert(1)", title: "bad" })
    expect(js.error?.code).toBe("23514")
    const img = await a.client.from("items").insert({ url: url("img"), url_normalized: url("img"), title: "img", image_url: "data:image/png;base64,xx" })
    expect(img.error?.code).toBe("23514")
  })
})

describe("tags", () => {
  it("users see only their own tags", async () => {
    const seenByA = (await a.client.from("tags").select("id")).data?.map((t) => t.id) ?? []
    expect(seenByA).toContain(tagA)
    expect(seenByA).not.toContain(tagB)
    expect((await anonClient(env).from("tags").select("id")).data ?? []).toEqual([])
  })

  it("tag names are unique per user, ignoring case", async () => {
    const dup = await a.client.from("tags").insert({ name: "Research" })
    expect(dup.error?.code).toBe("23505")
    const other = await b.client.from("tags").insert({ name: "Research" })
    expect(other.error).toBeNull()
  })

  it("nobody can create, rename or delete another user's tags", async () => {
    expect((await b.client.from("tags").insert({ owner_id: a.user.id, name: "x" })).error?.code).toBe("42501")
    expect((await b.client.from("tags").update({ name: "pwned" }).eq("id", tagA).select()).data ?? []).toEqual([])
    expect((await b.client.from("tags").delete().eq("id", tagA).select()).data ?? []).toEqual([])
    const { data } = await admin.from("tags").select("name").eq("id", tagA).single()
    expect(data?.name).toBe("research")
  })
})

describe("item_tags", () => {
  it("the owner can tag their item with their own tag", async () => {
    const res = await a.client.from("item_tags").insert({ item_id: itemA, tag_id: tagA })
    expect(res.error).toBeNull()
  })

  it("nobody can attach another user's tag, or tag another user's item", async () => {
    expect((await a.client.from("item_tags").insert({ item_id: itemA, tag_id: tagB })).error?.code).toBe("42501")
    expect((await b.client.from("item_tags").insert({ item_id: itemA, tag_id: tagB })).error?.code).toBe("42501")
  })

  it("other users cannot see or remove the item's tags", async () => {
    expect((await b.client.from("item_tags").select("item_id")).data).toEqual([])
    expect((await b.client.from("item_tags").delete().eq("item_id", itemA).select()).data ?? []).toEqual([])
    const { data } = await admin.from("item_tags").select("tag_id").eq("item_id", itemA)
    expect(data).toEqual([{ tag_id: tagA }])
  })
})

describe("set_item_tags", () => {
  it("replaces the item's tags, trims, ignores blanks and case duplicates", async () => {
    const res = await a.client.rpc("set_item_tags", { p_item_id: itemA, p_names: ["  Reading ", "reading", "", "Research", "new one"] })
    expect(res.error).toBeNull()
    const { data } = await a.client.from("item_tags").select("tags(name)").eq("item_id", itemA)
    const names = (data ?? []).map((row) => (row.tags as unknown as { name: string }).name).sort()
    expect(names).toEqual(["Reading", "new one", "research"])
  })

  it("another user cannot change the item's tags through the function", async () => {
    const res = await b.client.rpc("set_item_tags", { p_item_id: itemA, p_names: ["hijack"] })
    expect(res.error?.code).toBe("P0002")
    const { data } = await admin.from("item_tags").select("tag_id").eq("item_id", itemA)
    expect(data).toHaveLength(3)
  })

  it("signed-out visitors cannot call it", async () => {
    const res = await anonClient(env).rpc("set_item_tags", { p_item_id: itemA, p_names: ["x"] })
    expect(res.error).not.toBeNull()
  })

  it("refuses more than 20 tags", async () => {
    const names = Array.from({ length: 21 }, (_, i) => `t${i}`)
    expect((await a.client.rpc("set_item_tags", { p_item_id: itemA, p_names: names })).error?.code).toBe("22023")
  })

  it("deleting an item removes its tag links", async () => {
    const del = await a.client.from("items").delete().eq("id", itemA)
    expect(del.error).toBeNull()
    const { data } = await admin.from("item_tags").select("tag_id").eq("item_id", itemA)
    expect(data).toEqual([])
  })
})
