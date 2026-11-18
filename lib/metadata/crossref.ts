// Optional DOI lookup on the public Crossref API. Always non-fatal: any problem returns null.
// The host is fixed (api.crossref.org), so this does not go through the SSRF-guarded fetcher.
import type { ItemType } from "@/lib/types"
import { cleanText, normalizeDoi } from "./extract"

export type CrossrefWork = {
  title: string | null
  authors: string[]
  publishedOn: string | null
  publisher: string | null
  type: ItemType | null
}

type CrossrefAuthor = { given?: unknown; family?: unknown; name?: unknown }

function authorName(author: CrossrefAuthor): string | null {
  const family = cleanText(author.family, 100)
  const given = cleanText(author.given, 100)
  if (family) return given ? `${family}, ${given}` : family
  return cleanText(author.name, 200)
}

function dateFrom(value: unknown): string | null {
  const parts = (value as { "date-parts"?: unknown[][] } | undefined)?.["date-parts"]?.[0]
  if (!Array.isArray(parts) || typeof parts[0] !== "number") return null
  const [year, month, day] = parts as number[]
  if (year < 1000 || year > 9999) return null
  const pad = (n: number) => String(n).padStart(2, "0")
  if (typeof month === "number" && month >= 1 && month <= 12) {
    if (typeof day === "number" && day >= 1 && day <= 31) return `${year}-${pad(month)}-${pad(day)}`
    return `${year}-${pad(month)}`
  }
  return String(year)
}

function firstString(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value
}

export async function lookupDoi(rawDoi: string, fetchImpl: typeof fetch = fetch, timeoutMs = 4000): Promise<CrossrefWork | null> {
  const doi = normalizeDoi(rawDoi)
  if (!doi) return null
  const path = doi.split("/").map(encodeURIComponent).join("/")
  try {
    const response = await fetchImpl(`https://api.crossref.org/works/${path}`, {
      headers: { accept: "application/json", "user-agent": "LinkVault/1.0 (link preview)" },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "error",
    })
    if (!response.ok) return null
    const text = await response.text()
    if (text.length > 1_000_000) return null
    const message = (JSON.parse(text) as { message?: Record<string, unknown> }).message
    if (!message || typeof message !== "object") return null

    const authors = (Array.isArray(message.author) ? (message.author as CrossrefAuthor[]) : [])
      .map(authorName)
      .filter((name): name is string => Boolean(name))
      .slice(0, 50)
    const kind = typeof message.type === "string" ? message.type : ""
    const type: ItemType | null = kind.startsWith("book") || kind === "monograph" ? "book" : kind ? "paper" : null

    return {
      title: cleanText(firstString(message.title), 500),
      authors,
      publishedOn: dateFrom(message.issued) ?? dateFrom(message["published-print"]) ?? dateFrom(message["published-online"]),
      publisher: cleanText(firstString(message["container-title"]), 300) ?? cleanText(message.publisher, 300),
      type,
    }
  } catch {
    return null
  }
}
