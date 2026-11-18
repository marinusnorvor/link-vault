// Server-only: fetch a page safely, read its metadata, and fill gaps from Crossref when it has a DOI.
import { lookupDoi, type CrossrefWork } from "./crossref"
import type { PageMetadata } from "./extract"
import { parseMetadata } from "./parse"
import { safeFetchHtml } from "./safe-fetch"

export type { PageMetadata } from "./extract"
export { FetchRefused } from "./safe-fetch"

// Crossref only fills what the page did not provide; the page's own values win.
export function mergeCrossref(page: PageMetadata, work: CrossrefWork | null): PageMetadata {
  if (!work) return page
  return {
    ...page,
    title: page.title ?? work.title,
    authors: page.authors.length ? page.authors : work.authors,
    publishedOn: page.publishedOn ?? work.publishedOn,
    publisher: page.publisher ?? work.publisher,
    type: page.type ?? work.type,
  }
}

export async function fetchMetadata(url: string): Promise<{ url: string; metadata: PageMetadata }> {
  const page = await safeFetchHtml(url)
  const metadata = parseMetadata(page.html, page.url)
  const work = metadata.doi ? await lookupDoi(metadata.doi) : null
  return { url: page.url, metadata: mergeCrossref(metadata, work) }
}
