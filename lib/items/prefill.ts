// `/?add=<url>&title=<title>` (from the "Save to Link Vault" bookmarklet) opens the Add link
// dialog pre-filled. The values come from any website, so they are checked here on the server:
// the URL must be an absolute http(s) address within the item length limit, and the title is
// plain text, trimmed and cut to the item title limit. Nothing is saved until the user clicks Save,
// and saving runs the normal server validation again.
import { parseHttpUrl } from "@/lib/url/normalize"

export type ItemPrefill = { url: string; title: string }

const URL_MAX = 2048
const TITLE_MAX = 500

export function parsePrefill(params: { add?: string | string[]; title?: string | string[] }): ItemPrefill | undefined {
  const rawUrl = typeof params.add === "string" ? params.add.trim() : ""
  if (!rawUrl || rawUrl.length > URL_MAX) return undefined
  const url = parseHttpUrl(rawUrl)
  if (!url || url.href.length > URL_MAX) return undefined

  const rawTitle = typeof params.title === "string" ? params.title : ""
  // Collapse whitespace and drop control characters; cut by code points so emoji are not split.
  const title = Array.from(rawTitle.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim()).slice(0, TITLE_MAX).join("")
  return { url: url.href, title }
}
