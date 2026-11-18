// Server side: reads a page's HTML with cheerio and hands the tags to the shared extractor.
import * as cheerio from "cheerio"
import { extractMetadata, type MetaSource, type PageMetadata } from "./extract"

export { cleanText, normalizeDate, normalizeDoi, type PageMetadata } from "./extract"

export function sourceFromHtml(html: string): MetaSource {
  const $ = cheerio.load(html.length > 2_500_000 ? html.slice(0, 2_500_000) : html)
  const meta: [string, string][] = []
  $("meta").each((_, element) => {
    const attributes = element.attribs ?? {}
    const name = (attributes.name ?? attributes.property ?? attributes.itemprop ?? "").toLowerCase()
    if (name && typeof attributes.content === "string") meta.push([name, attributes.content])
  })
  const jsonLd: string[] = []
  $('script[type="application/ld+json"]').each((_, element) => { jsonLd.push($(element).text()) })
  const title = $("head title").first().text() || $("title").first().text() || null
  return { meta, title, imageSrc: $('link[rel="image_src"]').attr("href") ?? null, jsonLd }
}

export function parseMetadata(html: string, pageUrl: string): PageMetadata {
  return extractMetadata(sourceFromHtml(html), pageUrl)
}
