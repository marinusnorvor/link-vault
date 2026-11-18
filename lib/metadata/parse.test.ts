import { readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { cleanText, normalizeDate, normalizeDoi, parseMetadata } from "./parse"

const fixture = (name: string) => readFileSync(join(__dirname, "fixtures", name), "utf8")

describe("parseMetadata: journal article with citation tags", () => {
  const meta = parseMetadata(fixture("journal-article.html"), "https://www.sciencedirect.example/science/article/pii/S107")

  it("prefers citation_* tags over Open Graph and <title>", () => {
    expect(meta.title).toBe("Trust calibration in AI-assisted writing tools")
    expect(meta.description).toBe("We study how writers calibrate their trust in suggestions.")
    expect(meta.publisher).toBe("Journal of Human-Computer Studies")
  })

  it("reads authors (deduplicated), date, DOI and type", () => {
    expect(meta.authors).toEqual(["Okafor, Ngozi A.", "Lindqvist, Erik"])
    expect(meta.publishedOn).toBe("2024-03-07")
    expect(meta.doi).toBe("10.1016/j.ijhcs.2024.103201")
    expect(meta.type).toBe("paper")
  })

  it("makes relative image URLs absolute and keeps the site name", () => {
    expect(meta.imageUrl).toBe("https://www.sciencedirect.example/images/cover-182.jpg")
    expect(meta.siteName).toBe("ScienceDirect")
  })
})

describe("parseMetadata: news article with JSON-LD @graph", () => {
  const meta = parseMetadata(fixture("news-article.html"), "https://dailyledger.example/2025/11/four-day-weeks")

  it("uses JSON-LD headline, authors and date", () => {
    expect(meta.title).toBe("Cities test four-day weeks for public workers")
    expect(meta.authors).toEqual(["Maria Gonzalez", "Tom Becker"])
    expect(meta.publishedOn).toBe("2025-11-02")
    expect(meta.type).toBe("article")
  })

  it("decodes entities, prefers og:image and og:site_name", () => {
    expect(meta.description).toBe("Three cities report early results & mixed reactions.")
    expect(meta.imageUrl).toBe("https://cdn.dailyledger.example/img/four-day.jpg")
    expect(meta.siteName).toBe("The Daily Ledger")
    expect(meta.doi).toBeNull()
  })
})

describe("parseMetadata: book", () => {
  const meta = parseMetadata(fixture("book.html"), "https://bookshelf.example/books/quiet-lab")

  it("detects a book with its author, year and publisher", () => {
    expect(meta.type).toBe("book")
    expect(meta.title).toBe("The Quiet Laboratory")
    expect(meta.authors).toEqual(["Amara Diallo"])
    expect(meta.publishedOn).toBe("2019")
    expect(meta.publisher).toBe("Northfield Press")
    expect(meta.description).toBe("Essays on doing careful science in a loud world.")
  })
})

describe("parseMetadata: plain page", () => {
  const meta = parseMetadata(fixture("plain.html"), "https://www.tools.example/regex/tester")

  it("falls back to <title>, meta description, image_src and the host", () => {
    expect(meta.title).toBe("Handy Regex Tester")
    expect(meta.description).toBe("Test regular expressions in your browser.")
    expect(meta.imageUrl).toBe("https://www.tools.example/assets/preview.png")
    expect(meta.siteName).toBe("tools.example")
    expect(meta.type).toBeNull()
    expect(meta.authors).toEqual([])
  })
})

describe("parseMetadata: Dublin Core", () => {
  const meta = parseMetadata(fixture("dublin-core.html"), "https://repository.example/record/17")

  it("reads DC title, creators, date, publisher and a doi: identifier", () => {
    expect(meta.title).toBe("Soil carbon under rotational grazing")
    expect(meta.authors).toEqual(["Mensah, Kofi", "Ito, Haruka"])
    expect(meta.publishedOn).toBe("2022-06")
    expect(meta.publisher).toBe("University Research Repository")
    expect(meta.doi).toBe("10.5555/soil.2022.17")
  })
})

describe("parseMetadata: hostile page", () => {
  const meta = parseMetadata(fixture("hostile.html"), "https://evil.example/")

  it("never returns markup or script, and drops non-http images", () => {
    expect(meta.title).not.toMatch(/[<>]/)
    expect(meta.title).toBe("Free money")
    expect(meta.imageUrl).toBeNull()
    expect(meta.description).toBe("Line one line two")
  })

  it("ignores invalid DOIs, dates and broken JSON-LD", () => {
    expect(meta.doi).toBeNull()
    expect(meta.publishedOn).toBeNull()
    expect(meta.authors).toEqual([])
  })

  it("survives empty and enormous input", () => {
    expect(parseMetadata("", "https://example.com/").title).toBeNull()
    const huge = `<title>${"a".repeat(3_000_000)}</title>`
    expect(parseMetadata(huge, "https://example.com/").title?.length).toBeLessThanOrEqual(500)
  })
})

describe("helpers", () => {
  it("normalizeDoi accepts common forms", () => {
    expect(normalizeDoi("https://doi.org/10.1000/xyz123")).toBe("10.1000/xyz123")
    expect(normalizeDoi("doi: 10.1000/xyz123")).toBe("10.1000/xyz123")
    expect(normalizeDoi("10.1000")).toBeNull()
  })

  it("normalizeDate handles several formats", () => {
    expect(normalizeDate("2020/3/4")).toBe("2020-03-04")
    expect(normalizeDate("2020-02-30")).toBe("2020-02")
    expect(normalizeDate("March 14, 2020")).toBe("2020-03-14")
    expect(normalizeDate("2021")).toBe("2021")
    expect(normalizeDate("tomorrow")).toBeNull()
  })

  it("cleanText strips tags and caps the length", () => {
    expect(cleanText("<p>Hello <b>there</b></p>", 100)).toBe("Hello there")
    expect(cleanText("abcdef", 4)).toBe("abc…")
    expect(cleanText("   ", 10)).toBeNull()
  })
})
