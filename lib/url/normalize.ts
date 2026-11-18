// Turns a URL into the form used to detect duplicates (items.url_normalized):
// lowercased scheme and host, no default port, no fragment, tracking parameters removed,
// remaining query parameters sorted, and no trailing slash on the path.
// Shared by the web app and the extension so both detect the same duplicates.

const TRACKING_PARAMS = new Set([
  "fbclid", "gclid", "dclid", "gbraid", "wbraid", "msclkid", "yclid", "igshid", "twclid", "ttclid", "li_fat_id",
  "mc_cid", "mc_eid", "_hsenc", "_hsmi", "mkt_tok", "oly_anon_id", "oly_enc_id", "vero_id", "rb_clickid", "s_cid",
  "ref_src", "ref_url",
])

function isTrackingParam(name: string): boolean {
  const key = name.toLowerCase()
  return key.startsWith("utm_") || TRACKING_PARAMS.has(key)
}

// Returns null when the value is not an absolute http(s) URL.
export function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value.trim())
    return url.protocol === "http:" || url.protocol === "https:" ? url : null
  } catch {
    return null
  }
}

export function normalizeUrl(value: string): string | null {
  const url = parseHttpUrl(value)
  if (!url) return null

  url.hash = ""
  url.username = ""
  url.password = ""

  const kept = [...url.searchParams.entries()].filter(([name]) => !isTrackingParam(name))
  kept.sort(([a, av], [b, bv]) => (a === b ? av.localeCompare(bv) : a.localeCompare(b)))
  url.search = new URLSearchParams(kept).toString()

  // URL already lowercases the scheme and host and drops default ports.
  const result = url.toString()
  return url.search === "" && result.endsWith("/") ? result.slice(0, -1) : result
}

// Hostname without "www.", for showing where a link is from.
export function displayHost(value: string): string {
  const url = parseHttpUrl(value)
  return url ? url.hostname.replace(/^www\./, "") : ""
}
