import { describe, expect, it } from "vitest"
import { itemInputSchema } from "@/lib/items/schema"
import type { Item } from "@/lib/types"
import { itemInputFromSnapshot, readSnapshot, snapshotFromItem } from "./snapshot"

const item: Item = {
  id: "i1", url: "https://example.com/a", title: "A paper", description: "About things", imageUrl: "https://example.com/a.png", siteName: "example.com",
  type: "paper", organization: null, note: "My private thoughts", favorite: true, notApplying: false, source: "manual", authors: ["Okafor, N."],
  publishedOn: "2024-03-07", publisher: "Journal", doi: "10.1000/x", tags: ["research"], reminder: null, createdAt: "2026-11-18T00:00:00Z", updatedAt: "2026-11-18T00:00:00Z",
}

describe("snapshotFromItem", () => {
  it("leaves the private note out unless the sender includes it", () => {
    expect(snapshotFromItem(item, false)).not.toHaveProperty("note")
    expect(snapshotFromItem(item, true).note).toBe("My private thoughts")
  })

  it("never carries favorites, tags, reminders or ids", () => {
    const snapshot = snapshotFromItem(item, true) as Record<string, unknown>
    for (const key of ["id", "favorite", "tags", "reminder", "source", "notApplying"]) expect(snapshot).not.toHaveProperty(key)
  })
})

describe("readSnapshot and itemInputFromSnapshot", () => {
  it("round-trips a real snapshot into valid item input", () => {
    const input = itemInputFromSnapshot(readSnapshot(snapshotFromItem(item, true)))
    const parsed = itemInputSchema.safeParse(input)
    expect(parsed.success).toBe(true)
    expect(parsed.data).toMatchObject({ url: item.url, title: item.title, type: "paper", note: "My private thoughts", favorite: false, tags: [] })
  })

  it("survives junk and lets validation reject hostile content", () => {
    expect(readSnapshot(null)).toMatchObject({ url: "", title: "", type: "other", authors: [] })
    expect(readSnapshot({ type: "evil", authors: [1, "Ok"] })).toMatchObject({ type: "other", authors: ["Ok"] })
    const hostile = itemInputFromSnapshot(readSnapshot({ url: "javascript:alert(1)", title: "x", type: "article" }))
    expect(itemInputSchema.safeParse(hostile).success).toBe(false)
    const badImage = itemInputFromSnapshot(readSnapshot({ url: "https://ok.example", title: "x", image_url: "data:text/html,x" }))
    expect(itemInputSchema.safeParse(badImage).success).toBe(false)
  })
})
