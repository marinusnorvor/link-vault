import { describe, expect, it } from "vitest"
import { formatApa, formatAuthor, formatDate, joinAuthors, type CitationInput } from "./apa"

const base: CitationInput = { type: "paper", title: "Trust calibration in AI-assisted writing tools", url: "https://example.com/a", authors: [], publishedOn: null, publisher: null, siteName: null, doi: null }

describe("formatAuthor", () => {
  it("turns names into Family, I. I.", () => {
    expect(formatAuthor("Okafor, Ngozi A.")).toBe("Okafor, N. A.")
    expect(formatAuthor("Ngozi Adaeze Okafor")).toBe("Okafor, N. A.")
    expect(formatAuthor("Jean-Paul Sartre")).toBe("Sartre, J.-P.")
    expect(formatAuthor("Smith, J.A.")).toBe("Smith, J. A.")
    expect(formatAuthor("Lindqvist, Erik")).toBe("Lindqvist, E.")
  })

  it("keeps group authors and single names as written", () => {
    expect(formatAuthor("World Health Organization")).toBe("World Health Organization")
    expect(formatAuthor("The Writing Lab")).toBe("The Writing Lab")
    expect(formatAuthor("Plato")).toBe("Plato")
  })
})

describe("joinAuthors", () => {
  const people = (n: number) => Array.from({ length: n }, (_, i) => `Author${i + 1}, A.`)

  it("follows APA 7 rules for one, two, several and 21+ authors", () => {
    expect(joinAuthors(["Smith, John"])).toBe("Smith, J.")
    expect(joinAuthors(["Smith, John", "Doe, Ann"])).toBe("Smith, J., & Doe, A.")
    expect(joinAuthors(["Smith, John", "Doe, Ann", "Roe, Ben"])).toBe("Smith, J., Doe, A., & Roe, B.")
    expect(joinAuthors(people(20)).endsWith(", & Author20, A.")).toBe(true)
    const many = joinAuthors(people(25))
    expect(many).toContain("Author19, A., . . . Author25, A.")
    expect(many).not.toContain("Author20,")
    expect(joinAuthors([])).toBe("")
  })
})

describe("formatDate", () => {
  it("uses the year for papers and books, the full date for articles", () => {
    expect(formatDate("paper", "2024-03-07")).toBe("2024")
    expect(formatDate("book", "2019-01-01")).toBe("2019")
    expect(formatDate("article", "2025-11-02")).toBe("2025, November 2")
    expect(formatDate("article", "2025-11-01")).toBe("2025, November")
    expect(formatDate("article", "2025-01-01")).toBe("2025")
    expect(formatDate("article", null)).toBe("n.d.")
  })
})

describe("formatApa", () => {
  it("formats a journal paper with a DOI, journal in italics", () => {
    const citation = formatApa({ ...base, authors: ["Okafor, Ngozi A.", "Lindqvist, Erik"], publishedOn: "2024-03-07", publisher: "Journal of Human-Computer Studies", doi: "10.1016/j.ijhcs.2024.103201" })
    expect(citation.text).toBe("Okafor, N. A., & Lindqvist, E. (2024). Trust calibration in AI-assisted writing tools. Journal of Human-Computer Studies. https://doi.org/10.1016/j.ijhcs.2024.103201")
    expect(citation.segments.find((segment) => segment.italic)?.text).toBe("Journal of Human-Computer Studies")
    expect(citation.incomplete).toBe(false)
  })

  it("formats a book with its title in italics", () => {
    const citation = formatApa({ ...base, type: "book", title: "The Quiet Laboratory", authors: ["Amara Diallo"], publishedOn: "2019-01-01", publisher: "Northfield Press", url: "https://bookshelf.example/q" })
    expect(citation.text).toBe("Diallo, A. (2019). The Quiet Laboratory. Northfield Press. https://bookshelf.example/q")
    expect(citation.segments.find((segment) => segment.italic)?.text).toBe("The Quiet Laboratory.")
  })

  it("formats a web article with the full date and site name", () => {
    const citation = formatApa({ ...base, type: "article", title: "Cities test four-day weeks?", authors: ["Maria Gonzalez"], publishedOn: "2025-11-02", siteName: "The Daily Ledger", url: "https://dailyledger.example/x" })
    expect(citation.text).toBe("Gonzalez, M. (2025, November 2). Cities test four-day weeks? The Daily Ledger. https://dailyledger.example/x")
  })

  it("moves the title forward without authors and flags what is missing", () => {
    const citation = formatApa({ ...base, type: "article", title: "Untitled notes", siteName: "notes.example" })
    expect(citation.text).toBe("Untitled notes. (n.d.). notes.example. https://example.com/a")
    expect(citation.incomplete).toBe(true)
    expect(citation.missing).toEqual(["authors", "date"])
  })

  it("flags a paper without a journal, and accepts a DOI given as a link", () => {
    const citation = formatApa({ ...base, authors: ["Okafor, N."], publishedOn: "2024-01-01", doi: "https://doi.org/10.1000/xyz" })
    expect(citation.missing).toEqual(["journal"])
    expect(citation.text.endsWith(" https://doi.org/10.1000/xyz")).toBe(true)
  })

  it("does not repeat the site when it equals the title", () => {
    expect(formatApa({ ...base, type: "other", title: "Zotero", siteName: "zotero" }).text).toBe("Zotero. (n.d.). https://example.com/a")
  })
})
