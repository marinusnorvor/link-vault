import { describe, expect, it } from "vitest"
import { mergeCrossref } from "./index"
import type { PageMetadata } from "./extract"

const page: PageMetadata = { title: "Page title", description: "d", imageUrl: null, siteName: "site", type: null, authors: [], publishedOn: null, publisher: null, doi: "10.1000/x" }

describe("mergeCrossref", () => {
  it("fills only what the page did not provide", () => {
    const merged = mergeCrossref(page, { title: "Crossref title", authors: ["Okafor, N."], publishedOn: "2024-03-07", publisher: "Journal", type: "paper" })
    expect(merged).toMatchObject({ title: "Page title", authors: ["Okafor, N."], publishedOn: "2024-03-07", publisher: "Journal", type: "paper", description: "d" })
  })

  it("keeps the page's own values and survives a failed lookup", () => {
    const own = { ...page, authors: ["Page, A."], publishedOn: "2020", type: "article" as const }
    expect(mergeCrossref(own, { title: null, authors: ["Other, B."], publishedOn: "2024", publisher: null, type: "paper" })).toMatchObject({ authors: ["Page, A."], publishedOn: "2020", type: "article" })
    expect(mergeCrossref(page, null)).toEqual(page)
  })
})
