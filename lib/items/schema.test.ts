import { describe, expect, it } from "vitest"
import { itemInputSchema, publishedOnForInput, publishedOnSchema, splitAuthors, splitTags } from "./schema"

const valid = {
  url: " https://example.com/a ",
  title: "  A title ",
  description: "",
  imageUrl: "",
  siteName: " example.com ",
  type: "article" as const,
  organization: null,
  note: "  ",
  favorite: false,
  tags: ["research"],
  authors: [],
  publishedOn: "",
  publisher: undefined,
  doi: "",
}

describe("itemInputSchema", () => {
  it("trims values and turns empty optional fields into null", () => {
    const parsed = itemInputSchema.parse(valid)
    expect(parsed).toMatchObject({ url: "https://example.com/a", title: "A title", description: null, imageUrl: null, siteName: "example.com", note: null, publisher: null, doi: null, publishedOn: null })
  })

  it("requires an http(s) link and a title", () => {
    expect(itemInputSchema.safeParse({ ...valid, url: "javascript:alert(1)" }).success).toBe(false)
    expect(itemInputSchema.safeParse({ ...valid, url: "example.com" }).success).toBe(false)
    expect(itemInputSchema.safeParse({ ...valid, title: "   " }).success).toBe(false)
  })

  it("rejects image links that are not http(s)", () => {
    expect(itemInputSchema.safeParse({ ...valid, imageUrl: "data:image/png;base64,xx" }).success).toBe(false)
    expect(itemInputSchema.safeParse({ ...valid, imageUrl: "https://cdn.example.com/a.png" }).success).toBe(true)
  })

  it("rejects unknown types, too many tags and oversized text", () => {
    expect(itemInputSchema.safeParse({ ...valid, type: "Article" }).success).toBe(false)
    expect(itemInputSchema.safeParse({ ...valid, tags: Array.from({ length: 21 }, (_, i) => `t${i}`) }).success).toBe(false)
    expect(itemInputSchema.safeParse({ ...valid, tags: ["x".repeat(51)] }).success).toBe(false)
    expect(itemInputSchema.safeParse({ ...valid, title: "x".repeat(501) }).success).toBe(false)
    expect(itemInputSchema.safeParse({ ...valid, note: "x".repeat(20001) }).success).toBe(false)
  })
})

describe("publishedOnSchema", () => {
  it("accepts a year, a year and month, or a full date", () => {
    expect(publishedOnSchema.parse("2026")).toBe("2026-01-01")
    expect(publishedOnSchema.parse("2026-03")).toBe("2026-03-01")
    expect(publishedOnSchema.parse("2024-02-29")).toBe("2024-02-29")
    expect(publishedOnSchema.parse("")).toBeNull()
  })

  it("rejects impossible or badly formatted dates", () => {
    for (const bad of ["2026-02-30", "2026-13", "26", "March 2026", "0999"]) {
      expect(publishedOnSchema.safeParse(bad).success).toBe(false)
    }
  })

  it("shows January 1st as just the year when editing", () => {
    expect(publishedOnForInput("2026-01-01")).toBe("2026")
    expect(publishedOnForInput("2026-03-14")).toBe("2026-03-14")
    expect(publishedOnForInput(null)).toBe("")
  })
})

describe("splitAuthors and splitTags", () => {
  it("splits authors on semicolons and tags on commas", () => {
    expect(splitAuthors("Smith, J.; Doe, A. ;")).toEqual(["Smith, J.", "Doe, A."])
    expect(splitTags(" research, , reading list ")).toEqual(["research", "reading list"])
  })
})
