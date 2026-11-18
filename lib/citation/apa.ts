// APA 7-style references for saved items. Pure functions, unit tested.
//   Paper:   Author, A. A., & Author, B. B. (2020). Title of article. Journal Name. https://doi.org/...
//   Book:    Author, A. A. (2020). Title of book. Publisher. https://doi.org/...
//   Article: Author, A. A. (2020, March 14). Title of article. Site Name. https://...
//   No author: the title moves to the author position: Title. (2020). Site Name. https://...
import type { ItemType } from "@/lib/types"

export type CitationInput = {
  type: ItemType
  title: string
  url: string
  authors: string[]
  publishedOn: string | null // YYYY-MM-DD; 1 January means "year only" (decision 33)
  publisher: string | null
  siteName: string | null
  doi: string | null
}

export type CitationSegment = { text: string; italic?: boolean }
export type Citation = { text: string; segments: CitationSegment[]; incomplete: boolean; missing: string[] }

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

// Words that suggest a group author ("World Health Organization") rather than a person.
const GROUP_WORDS = /\b(organi[sz]ation|university|institute|association|laborator(y|ies)|lab|society|council|foundation|agency|department|ministry|group|committee|cent(er|re)|inc|ltd|llc|team|project|consortium|commission|office|press|bank|network|the)\b/i

function initials(given: string): string {
  return given
    .replace(/\./g, ". ")
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.split("-").map((piece) => `${Array.from(piece)[0]?.toUpperCase() ?? ""}.`).join("-"))
    .join(" ")
}

// "Okafor, Ngozi A." or "Ngozi A. Okafor" -> "Okafor, N. A."; group names are kept as written.
export function formatAuthor(raw: string): string {
  const name = raw.replace(/\s+/g, " ").trim()
  if (!name) return ""
  if (name.includes(",")) {
    const [family, ...rest] = name.split(",")
    const given = rest.join(" ").trim()
    return given ? `${family.trim()}, ${initials(given)}` : family.trim()
  }
  const words = name.split(" ")
  if (words.length === 1 || words.length > 4 || GROUP_WORDS.test(name)) return name
  const family = words[words.length - 1]
  return `${family}, ${initials(words.slice(0, -1).join(" "))}`
}

export function joinAuthors(authors: string[]): string {
  const names = authors.map(formatAuthor).filter(Boolean)
  if (names.length === 0) return ""
  if (names.length === 1) return names[0]
  if (names.length === 2) return `${names[0]}, & ${names[1]}`
  if (names.length <= 20) return `${names.slice(0, -1).join(", ")}, & ${names[names.length - 1]}`
  return `${names.slice(0, 19).join(", ")}, . . . ${names[names.length - 1]}`
}

export function formatDate(type: ItemType, publishedOn: string | null): string {
  const match = publishedOn ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(publishedOn) : null
  if (!match) return "n.d."
  const [, year, month, day] = match
  const yearOnly = month === "01" && day === "01"
  if (type === "paper" || type === "book" || yearOnly) return year
  const monthName = MONTHS[Number(month) - 1]
  return day === "01" ? `${year}, ${monthName}` : `${year}, ${monthName} ${Number(day)}`
}

function withPeriod(text: string): string {
  const trimmed = text.trim()
  return /[.?!]$/.test(trimmed) ? trimmed : `${trimmed}.`
}

function doiLink(doi: string): string {
  return `https://doi.org/${doi.trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/^doi:\s*/i, "")}`
}

export function formatApa(input: CitationInput): Citation {
  const authors = joinAuthors(input.authors)
  const date = formatDate(input.type, input.publishedOn)
  // Papers and books cite the journal or publisher; other types cite the site.
  const source = input.type === "paper" || input.type === "book" ? input.publisher ?? input.siteName : input.siteName ?? input.publisher
  const link = input.doi ? doiLink(input.doi) : input.url
  const titleItalic = input.type === "book"
  const sourceItalic = input.type === "paper"

  const segments: CitationSegment[] = []
  if (authors) {
    segments.push({ text: `${withPeriod(authors)} (${date}). ` })
    segments.push({ text: withPeriod(input.title), italic: titleItalic })
  } else {
    segments.push({ text: withPeriod(input.title), italic: titleItalic })
    segments.push({ text: ` (${date}).` })
  }
  if (source && source.trim().toLowerCase() !== input.title.trim().toLowerCase()) {
    segments.push({ text: " " })
    segments.push({ text: source.trim(), italic: sourceItalic })
    segments.push({ text: "." })
  }
  segments.push({ text: ` ${link}` })

  const missing: string[] = []
  if (!authors) missing.push("authors")
  if (date === "n.d.") missing.push("date")
  if ((input.type === "paper" || input.type === "book") && !input.publisher) missing.push(input.type === "paper" ? "journal" : "publisher")

  const text = segments.map((segment) => segment.text).join("")
  return { text, segments, incomplete: missing.length > 0, missing }
}
