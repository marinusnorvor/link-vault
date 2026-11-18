"use client"

import { useState } from "react"
import { displayHost, parseHttpUrl } from "@/lib/url/normalize"

// Soft gradients for the placeholder tile, picked by a stable hash of the site.
const TILES = [
  "from-indigo-100 via-violet-50 to-amber-50 text-indigo-600 dark:from-indigo-950 dark:via-violet-950/70 dark:to-slate-900 dark:text-indigo-200",
  "from-emerald-100 via-teal-50 to-sky-50 text-emerald-700 dark:from-emerald-950 dark:via-teal-950/70 dark:to-slate-900 dark:text-emerald-200",
  "from-rose-100 via-orange-50 to-amber-50 text-rose-600 dark:from-rose-950 dark:via-orange-950/60 dark:to-slate-900 dark:text-rose-200",
  "from-sky-100 via-indigo-50 to-violet-50 text-sky-700 dark:from-sky-950 dark:via-indigo-950/70 dark:to-slate-900 dark:text-sky-200",
  "from-amber-100 via-yellow-50 to-lime-50 text-amber-700 dark:from-amber-950 dark:via-yellow-950/50 dark:to-slate-900 dark:text-amber-200",
]

function tileFor(key: string): string {
  let hash = 0
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return TILES[hash % TILES.length]
}

function firstLetter(title: string, url: string): string {
  const source = title.trim() || displayHost(url)
  return (Array.from(source)[0] ?? "?").toUpperCase()
}

// Cover image for an item, or a colored tile with the first letter when there is no image
// or it fails to load.
export function ItemImage({ src, title, url, className = "", letterClassName = "text-5xl", imgClassName = "" }: { src: string | null | undefined; title: string; url: string; className?: string; letterClassName?: string; imgClassName?: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const usable = src && parseHttpUrl(src) && failedSrc !== src
  if (usable) {
    return <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedSrc(src)} className={`size-full object-cover ${imgClassName} ${className}`} />
  }
  return <span aria-hidden="true" className={`flex size-full items-center justify-center bg-gradient-to-br font-semibold ${tileFor(displayHost(url) || title)} ${letterClassName} ${className}`}>{firstLetter(title, url)}</span>
}

// Small site icon loaded from the site itself (not a third-party service), with a letter fallback.
export function SiteIcon({ url, className = "size-4" }: { url: string; className?: string }) {
  const parsed = parseHttpUrl(url)
  const [failed, setFailed] = useState(false)
  if (!parsed || failed) {
    return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-sm bg-muted text-[9px] font-semibold text-muted-foreground ${className}`}>{firstLetter("", url)}</span>
  }
  return <img src={`${parsed.origin}/favicon.ico`} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={`shrink-0 rounded-sm ${className}`} />
}
