import { describe, expect, it } from "vitest"
import type { Application, Item } from "@/lib/types"
import { EXPORT_HEADER, exportLines } from "./export"

const item = (overrides: Partial<Item> = {}): Item => ({
  id: "i1", url: "https://example.com/a", title: "A title", description: null, imageUrl: null, siteName: null, type: "opportunity",
  organization: "Org", note: null, favorite: true, notApplying: false, source: "manual", authors: [], publishedOn: null, publisher: null, doi: null,
  tags: ["research", "grants"], reminder: { remindAt: "2026-12-01T08:00:00Z", sentAt: null }, createdAt: "2026-11-18T23:30:00Z", updatedAt: "2026-11-18T23:30:00Z",
  ...overrides,
})
const application: Application = { id: "a1", itemId: "i1", status: "interview", deadline: "2026-12-15T22:59:00Z", appliedOn: null, notes: null, checklist: [], createdAt: "", updatedAt: "" }

describe("exportLines", () => {
  it("writes a header and one row per item, with tags, application and dates in the user's timezone", () => {
    const lines = [...exportLines([item()], [application], "Europe/Amsterdam")]
    expect(lines).toHaveLength(2)
    expect(lines[0].split(",")).toHaveLength(EXPORT_HEADER.length)
    expect(lines[1]).toBe('"A title","https://example.com/a","Opportunity","Org","research; grants","","","yes","2026-11-19","","","","","Interview","2026-12-15","2026-12-01 09:00"')
  })

  it("neutralizes formulas in every user-controlled field", () => {
    const hostile = item({ title: "=HYPERLINK(\"http://evil\")", note: "+1+1", organization: "@SUM(A1)", description: "-2+3", tags: ["=cmd"] })
    const row = [...exportLines([hostile], [], "UTC")][1]
    for (const cell of row.split('","')) expect(cell.replace(/^"/, "")).not.toMatch(/^[=+\-@]/)
    expect(row).toContain(`"'=HYPERLINK(""http://evil"")"`)
    expect(row).toContain(`"'+1+1"`)
    expect(row).toContain(`"'@SUM(A1)"`)
    expect(row).toContain(`"'-2+3"`)
    expect(row).toContain(`"'=cmd"`)
  })

  it("handles an empty library", () => {
    expect([...exportLines([], [], "UTC")]).toHaveLength(1)
  })
})
