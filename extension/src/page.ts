// Reads the current tab: its URL and the page's meta tags. Uses activeTab + scripting, so it only
// works on the tab the user opened the popup on, and only at that moment.
import type { MetaSource } from "@/lib/metadata/extract"

export type CurrentPage = { url: string; tabTitle: string; source: MetaSource | null }

// Runs inside the page. Must be self-contained (Chrome serializes it) and only returns plain data.
function collectPageMeta(): MetaSource {
  const meta: [string, string][] = []
  for (const element of Array.from(document.querySelectorAll("meta"))) {
    const key = (element.getAttribute("name") || element.getAttribute("property") || element.getAttribute("itemprop") || "").toLowerCase()
    const content = element.getAttribute("content")
    if (key && content !== null && meta.length < 500) meta.push([key.slice(0, 200), content.slice(0, 5000)])
  }
  const jsonLd = Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
    .slice(0, 20)
    .map((script) => (script.textContent || "").slice(0, 200_000))
  const imageSrc = document.querySelector('link[rel="image_src"]')?.getAttribute("href") ?? null
  return { meta, title: document.title ? document.title.slice(0, 1000) : null, imageSrc, jsonLd }
}

export async function readCurrentPage(): Promise<CurrentPage | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab?.id || !tab.url) return null
  const page: CurrentPage = { url: tab.url, tabTitle: tab.title ?? "", source: null }
  if (!/^https?:\/\//i.test(tab.url)) return page
  try {
    const [result] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: collectPageMeta })
    page.source = (result?.result as MetaSource | undefined) ?? null
  } catch {
    // Some pages cannot be scripted (for example the browser's web store); use the tab title.
  }
  return page
}
