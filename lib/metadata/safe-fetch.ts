// Server-only: fetches a user-supplied URL with SSRF protection (see docs/ARCHITECTURE.md).
//
// - Only http and https, only allowed ports (80 and 443 by default), URL at most 2048 characters.
// - The hostname is resolved first and EVERY address must be public. The connection is then
//   made to that exact address (the DNS answer is pinned), so a second, different DNS answer
//   cannot redirect the request to an internal address (DNS rebinding).
// - Redirects are followed by hand, at most 5, and each hop is checked again from scratch.
// - Total time is limited (5 s), the body is limited after decompression (2 MB), and only HTML
//   content types are read. No cookies or credentials are ever sent.
import http, { type IncomingMessage } from "node:http"
import https from "node:https"
import { lookup as dnsLookup } from "node:dns/promises"
import { isIP, type LookupFunction } from "node:net"
import { Readable } from "node:stream"
import zlib from "node:zlib"
import { isBlockedAddress } from "./address"

export type RefusalReason = "invalid_url" | "blocked_address" | "too_many_redirects" | "timeout" | "too_large" | "not_html" | "http_error" | "network"

export class FetchRefused extends Error {
  constructor(public readonly reason: RefusalReason, message: string) {
    super(message)
    this.name = "FetchRefused"
  }
}

export type ResolvedAddress = { address: string; family: 4 | 6 }

export type SafeFetchOptions = {
  maxRedirects?: number
  timeoutMs?: number
  maxBytes?: number
  allowedPorts?: number[]
  userAgent?: string
  // Replaceable for tests only.
  resolve?: (hostname: string) => Promise<ResolvedAddress[]>
  isBlocked?: (address: string) => boolean
}

export type FetchedPage = { url: string; status: number; contentType: string; html: string }

const MAX_URL_LENGTH = 2048
const HTML_TYPES = ["text/html", "application/xhtml+xml"]

async function systemResolve(hostname: string): Promise<ResolvedAddress[]> {
  const results = await dnsLookup(hostname, { all: true, verbatim: true })
  return results.map((entry) => ({ address: entry.address, family: entry.family === 6 ? 6 : 4 }))
}

function checkUrl(value: string, allowedPorts: number[]): URL {
  if (value.length > MAX_URL_LENGTH) throw new FetchRefused("invalid_url", "The link is too long.")
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new FetchRefused("invalid_url", "That is not a valid link.")
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new FetchRefused("invalid_url", "Only http and https links can be read.")
  const port = url.port ? Number(url.port) : url.protocol === "https:" ? 443 : 80
  if (!allowedPorts.includes(port)) throw new FetchRefused("invalid_url", "Links on that port cannot be read.")
  url.username = ""
  url.password = ""
  url.hash = ""
  return url
}

async function resolveSafely(url: URL, resolve: NonNullable<SafeFetchOptions["resolve"]>, isBlocked: (address: string) => boolean): Promise<ResolvedAddress> {
  const hostname = url.hostname.startsWith("[") ? url.hostname.slice(1, -1) : url.hostname
  const literal = isIP(hostname)
  let addresses: ResolvedAddress[]
  if (literal) {
    addresses = [{ address: hostname, family: literal === 6 ? 6 : 4 }]
  } else {
    try {
      addresses = await resolve(hostname)
    } catch {
      throw new FetchRefused("network", "That website could not be found.")
    }
  }
  if (addresses.length === 0) throw new FetchRefused("network", "That website could not be found.")
  // Refuse if ANY answer is internal, so a mixed answer cannot be used to reach the inside.
  if (addresses.some((entry) => isBlocked(entry.address))) throw new FetchRefused("blocked_address", "That address is not allowed.")
  return addresses[0]
}

function pinnedLookup(target: ResolvedAddress): LookupFunction {
  return (_hostname, options, callback) => {
    if (options.all) callback(null, [{ address: target.address, family: target.family }])
    else callback(null, target.address, target.family)
  }
}

function charsetOf(contentType: string, head: Buffer): string {
  const fromHeader = /charset\s*=\s*"?([\w-]+)/i.exec(contentType)?.[1]
  if (fromHeader) return fromHeader
  const sniff = head.subarray(0, 2048).toString("latin1")
  return /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(sniff)?.[1] ?? "utf-8"
}

function decode(body: Buffer, contentType: string): string {
  try {
    return new TextDecoder(charsetOf(contentType, body)).decode(body)
  } catch {
    return new TextDecoder("utf-8").decode(body)
  }
}

function decompressed(response: IncomingMessage): Readable {
  const encoding = String(response.headers["content-encoding"] ?? "identity").toLowerCase().trim()
  if (encoding === "identity" || encoding === "") return response
  if (encoding === "gzip" || encoding === "x-gzip") return response.pipe(zlib.createGunzip())
  if (encoding === "deflate") return response.pipe(zlib.createInflate())
  if (encoding === "br") return response.pipe(zlib.createBrotliDecompress())
  throw new FetchRefused("not_html", "The page uses an unsupported encoding.")
}

export async function safeFetchHtml(input: string, options: SafeFetchOptions = {}): Promise<FetchedPage> {
  const maxRedirects = options.maxRedirects ?? 5
  const timeoutMs = options.timeoutMs ?? 5000
  const maxBytes = options.maxBytes ?? 2 * 1024 * 1024
  const allowedPorts = options.allowedPorts ?? [80, 443]
  const resolve = options.resolve ?? systemResolve
  const isBlocked = options.isBlocked ?? isBlockedAddress
  const userAgent = options.userAgent ?? "LinkVault/1.0 (link preview)"

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const timedOut = () => new FetchRefused("timeout", "The page took too long to respond.")
  // DNS lookups cannot be cancelled, so they race against the same deadline.
  const deadline = new Promise<never>((_, reject) => controller.signal.addEventListener("abort", () => reject(timedOut()), { once: true }))
  deadline.catch(() => {})

  try {
    let current = checkUrl(input, allowedPorts)
    for (let hop = 0; ; hop++) {
      const target = await Promise.race([resolveSafely(current, resolve, isBlocked), deadline])

      const response = await new Promise<IncomingMessage>((resolveResponse, reject) => {
        const client = current.protocol === "https:" ? https : http
        const hostname = current.hostname.startsWith("[") ? current.hostname.slice(1, -1) : current.hostname
        const request = client.request(
          {
            protocol: current.protocol,
            hostname,
            port: current.port || undefined,
            path: `${current.pathname}${current.search}`,
            method: "GET",
            agent: false,
            lookup: pinnedLookup(target),
            servername: isIP(hostname) ? undefined : hostname,
            signal: controller.signal,
            headers: {
              "user-agent": userAgent,
              accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
              "accept-encoding": "gzip, deflate, br",
              "accept-language": "en,*;q=0.5",
            },
          },
          resolveResponse,
        )
        request.on("error", (error) => reject(controller.signal.aborted ? timedOut() : error instanceof FetchRefused ? error : new FetchRefused("network", "The page could not be reached.")))
        request.end()
      })

      const status = response.statusCode ?? 0
      if (status >= 300 && status < 400 && response.headers.location) {
        response.resume()
        if (hop + 1 > maxRedirects) throw new FetchRefused("too_many_redirects", "The page redirects too many times.")
        let next: string
        try {
          next = new URL(response.headers.location, current).toString()
        } catch {
          throw new FetchRefused("invalid_url", "The page redirects to an invalid link.")
        }
        current = checkUrl(next, allowedPorts)
        continue
      }
      if (status < 200 || status >= 300) {
        response.resume()
        throw new FetchRefused("http_error", `The page answered with HTTP ${status}.`)
      }

      const contentType = String(response.headers["content-type"] ?? "")
      if (!HTML_TYPES.some((type) => contentType.toLowerCase().startsWith(type))) {
        response.resume()
        throw new FetchRefused("not_html", "That link is not a web page.")
      }
      const declared = Number(response.headers["content-length"] ?? 0)
      if (declared > maxBytes) {
        response.destroy()
        throw new FetchRefused("too_large", "The page is too large to read.")
      }

      const chunks: Buffer[] = []
      let total = 0
      try {
        for await (const chunk of decompressed(response)) {
          total += (chunk as Buffer).length
          if (total > maxBytes) throw new FetchRefused("too_large", "The page is too large to read.")
          chunks.push(chunk as Buffer)
        }
      } catch (error) {
        response.destroy()
        if (error instanceof FetchRefused) throw error
        if (controller.signal.aborted) throw timedOut()
        throw new FetchRefused("network", "The page could not be read.")
      }
      const body = Buffer.concat(chunks)
      return { url: current.toString(), status, contentType, html: decode(body, contentType) }
    }
  } finally {
    clearTimeout(timer)
  }
}
