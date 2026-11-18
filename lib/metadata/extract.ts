// Extracts link details from a page's meta tags. Priority (docs/ARCHITECTURE.md): citation_* meta
// tags, JSON-LD, Open Graph, Twitter cards, Dublin Core, then <title> and meta description.
// Returns plain text only: no HTML from the page ever leaves this module.
// Pure (no HTML parser): the server feeds it from cheerio (parse.ts), the extension from the
// live page, so both read pages the same way.
import type { ItemType } from "@/lib/types"
import { displayHost, parseHttpUrl } from "@/lib/url/normalize"

export type PageMetadata = {
  title: string | null
  description: string | null
  imageUrl: string | null
  siteName: string | null
  type: ItemType | null
  authors: string[]
  publishedOn: string | null // "YYYY", "YYYY-MM" or "YYYY-MM-DD"
  publisher: string | null
  doi: string | null
}

// Collapses whitespace, removes any markup, and caps the length.
export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null
  const text = value
    .replace(/<[^>]*>/g, " ")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f�]/g, "")
    .replace(/\s+/g, " ")
    .trim()
  if (!text) return null
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
}

export function normalizeDoi(value: unknown): string | null {
  if (typeof value !== "string") return null
  const doi = value.trim().replace(/^doi:\s*/i, "").replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
  return /^10\.\d{4,9}\/\S+$/.test(doi) && doi.length <= 200 ? doi : null
}

// "2020/3/14", "2020-03-14T10:00:00Z", "2020" or "March 14, 2020" become "YYYY[-MM[-DD]]".
export function normalizeDate(value: unknown): string | null {
  if (typeof value !== "string") return null
  const text = value.trim()
  const match = /^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?(?:$|[T\s])/.exec(text)
  if (match) {
    const [, year, month, day] = match
    const mm = month ? month.padStart(2, "0") : null
    const dd = day ? day.padStart(2, "0") : null
    if (mm && (Number(mm) < 1 || Number(mm) > 12)) return year
    if (dd && mm) {
      const check = new Date(Date.UTC(Number(year), Number(mm) - 1, Number(dd)))
      if (check.getUTCDate() !== Number(dd)) return `${year}-${mm}`
      return `${year}-${mm}-${dd}`
    }
    return mm ? `${year}-${mm}` : year
  }
  if (!/[a-z]/i.test(text) || !/\d{4}/.test(text)) return null
  const parsed = Date.parse(`${text} UTC`)
  if (Number.isNaN(parsed)) return null
  return new Date(parsed).toISOString().slice(0, 10)
}

function absoluteImage(value: unknown, base: string): string | null {
  if (typeof value !== "string" || !value.trim()) return null
  try {
    const url = new URL(value.trim(), base)
    return parseHttpUrl(url.toString()) && url.toString().length <= 2048 ? url.toString() : null
  } catch {
    return null
  }
}

type JsonLdNode = Record<string, unknown>

const ARTICLE_TYPES = ["Article", "NewsArticle", "BlogPosting", "Report", "TechArticle", "ScholarlyArticle", "MedicalScholarlyArticle"]
const PAPER_TYPES = ["ScholarlyArticle", "MedicalScholarlyArticle"]
const BOOK_TYPES = ["Book"]

function typesOf(node: JsonLdNode): string[] {
  const type = node["@type"]
  return (Array.isArray(type) ? type : [type]).filter((value): value is string => typeof value === "string")
}

function jsonLdNodes(scripts: string[]): JsonLdNode[] {
  const nodes: JsonLdNode[] = []
  const visit = (value: unknown, depth: number) => {
    if (depth > 4 || nodes.length > 200 || !value || typeof value !== "object") return
    if (Array.isArray(value)) return value.forEach((entry) => visit(entry, depth + 1))
    const node = value as JsonLdNode
    nodes.push(node)
    if (node["@graph"]) visit(node["@graph"], depth + 1)
  }
  for (const raw of scripts.slice(0, 50)) {
    if (raw.length > 500_000) continue
    try {
      visit(JSON.parse(raw), 0)
    } catch {
      // Broken JSON-LD is common; ignore it.
    }
  }
  return nodes
}

function nameOf(value: unknown): string | null {
  if (typeof value === "string") return value
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const name = (value as JsonLdNode).name
    if (typeof name === "string") return name
  }
  return null
}

function namesOf(value: unknown): string[] {
  const list = Array.isArray(value) ? value : value ? [value] : []
  return list.map(nameOf).filter((name): name is string => Boolean(name))
}

function imageOf(value: unknown): string | null {
  if (typeof value === "string") return value
  if (Array.isArray(value)) return imageOf(value[0])
  if (value && typeof value === "object") {
    const url = (value as JsonLdNode).url ?? (value as JsonLdNode).contentUrl
    return typeof url === "string" ? url : null
  }
  return null
}

function first<T>(...values: (T | null | undefined)[]): T | null {
  for (const value of values) if (value !== null && value !== undefined && value !== "") return value
  return null
}

// What a page offers, independent of how it was read.
export type MetaSource = {
  meta: [string, string][] // [lowercased name, property or itemprop, content]
  title: string | null
  imageSrc: string | null // <link rel="image_src" href>
  jsonLd: string[] // contents of <script type="application/ld+json">
}

export function extractMetadata(source: MetaSource, pageUrl: string): PageMetadata {
  // All values of <meta name|property="key">, case-insensitive.
  const metaAll = (key: string): string[] => {
    const lower = key.toLowerCase()
    return source.meta.filter(([name, content]) => name === lower && typeof content === "string").map(([, content]) => content)
  }
  const meta = (...keys: string[]) => first(...keys.map((key) => metaAll(key)[0]))

  const nodes = jsonLdNodes(source.jsonLd)
  const main = nodes.find((node) => typesOf(node).some((type) => [...ARTICLE_TYPES, ...BOOK_TYPES].includes(type)))
  const mainTypes = main ? typesOf(main) : []
  const isPartOf = main?.isPartOf as unknown

  const citationAuthors = metaAll("citation_author")
  const jsonAuthors = main ? namesOf(main.author) : []
  const dcAuthors = [...metaAll("dc.creator"), ...metaAll("dcterms.creator")]
  const authorSource = citationAuthors.length ? citationAuthors : jsonAuthors.length ? jsonAuthors : dcAuthors.length ? dcAuthors : metaAll("author").slice(0, 1)
  const authors = [...new Set(authorSource.map((author) => cleanText(author, 200)).filter((author): author is string => Boolean(author)))].slice(0, 50)

  const doi = first(
    normalizeDoi(meta("citation_doi")),
    normalizeDoi(meta("prism.doi")),
    normalizeDoi(meta("bepress_citation_doi")),
    ...[...metaAll("dc.identifier"), ...metaAll("dcterms.identifier")].map(normalizeDoi),
    normalizeDoi(typeof main?.identifier === "string" ? main.identifier : null),
    normalizeDoi(/doi\.org\/(10\.\d{4,9}\/[^\s?#]+)/i.exec(pageUrl)?.[1]),
  )

  const ogType = (meta("og:type") ?? "").toLowerCase()
  const scholarly = Boolean(meta("citation_journal_title", "citation_conference_title", "citation_dissertation_institution", "citation_technical_report_institution")) || mainTypes.some((type) => PAPER_TYPES.includes(type))
  const book = Boolean(meta("citation_isbn", "books:isbn", "book:isbn")) || mainTypes.some((type) => BOOK_TYPES.includes(type)) || ogType.startsWith("book")
  const article = ogType === "article" || mainTypes.some((type) => ARTICLE_TYPES.includes(type))
  const type: ItemType | null = scholarly ? "paper" : book ? "book" : article ? "article" : null

  return {
    title: cleanText(first(meta("citation_title"), nameOf(main?.headline), nameOf(main?.name), meta("og:title"), meta("twitter:title"), meta("dc.title", "dcterms.title"), source.title), 500),
    description: cleanText(first(meta("citation_abstract"), typeof main?.description === "string" ? main.description : null, meta("og:description"), meta("twitter:description"), meta("dc.description", "dcterms.description"), meta("description")), 5000),
    imageUrl: first(
      absoluteImage(meta("og:image:secure_url"), pageUrl),
      absoluteImage(meta("og:image", "og:image:url"), pageUrl),
      absoluteImage(meta("twitter:image", "twitter:image:src"), pageUrl),
      absoluteImage(imageOf(main?.image), pageUrl),
      absoluteImage(source.imageSrc, pageUrl),
    ),
    siteName: cleanText(first(meta("og:site_name"), meta("application-name"), nameOf(main?.publisher), displayHost(pageUrl)), 200),
    type,
    authors,
    publishedOn: first(
      normalizeDate(meta("citation_publication_date")),
      normalizeDate(meta("citation_date")),
      normalizeDate(meta("citation_online_date")),
      normalizeDate(typeof main?.datePublished === "string" ? main.datePublished : null),
      normalizeDate(meta("article:published_time")),
      normalizeDate(meta("dc.date", "dcterms.date", "dcterms.issued")),
    ),
    publisher: cleanText(first(meta("citation_journal_title"), meta("citation_conference_title"), meta("citation_publisher"), nameOf(isPartOf), book ? nameOf(main?.publisher) : null, meta("dc.publisher", "dcterms.publisher")), 300),
    doi,
  }
}
