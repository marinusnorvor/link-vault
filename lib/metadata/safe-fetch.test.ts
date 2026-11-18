// SSRF protection tests against a real local HTTP server.
// The server listens on 127.0.0.1. Most tests treat that one address as "public" (through the
// test-only isBlocked option) so redirects and limits can be exercised; every other address is
// judged by the real blocklist. Separate tests prove 127.0.0.1 itself is refused by default.
import { createServer, type IncomingHttpHeaders, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { gzipSync } from "node:zlib"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { isBlockedAddress } from "./address"
import { FetchRefused, safeFetchHtml, type ResolvedAddress, type SafeFetchOptions } from "./safe-fetch"

let server: Server
let port = 0
let lastHeaders: IncomingHttpHeaders = {}
const html = (body: string) => `<!doctype html><html><head><title>${body}</title></head><body>${body}</body></html>`

beforeAll(async () => {
  server = createServer((req, res) => {
    lastHeaders = req.headers
    const url = new URL(req.url ?? "/", "http://local")
    const to = url.searchParams.get("to")
    switch (url.pathname) {
      case "/page":
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(html("Hello page"))
        return
      case "/redirect":
        res.writeHead(302, { location: to ?? "/page" }).end()
        return
      case "/chain": {
        const n = Number(url.searchParams.get("n"))
        res.writeHead(301, { location: n > 1 ? `/chain?n=${n - 1}` : "/page" }).end()
        return
      }
      case "/huge":
        res.writeHead(200, { "content-type": "text/html" })
        for (let i = 0; i < 40; i++) res.write("x".repeat(100_000))
        res.end()
        return
      case "/huge-declared":
        res.writeHead(200, { "content-type": "text/html", "content-length": String(50 * 1024 * 1024) })
        res.end("x")
        return
      case "/gzip-bomb":
        res.writeHead(200, { "content-type": "text/html", "content-encoding": "gzip" }).end(gzipSync(Buffer.alloc(5 * 1024 * 1024, 32)))
        return
      case "/gzip-ok":
        res.writeHead(200, { "content-type": "text/html", "content-encoding": "gzip" }).end(gzipSync(html("Zipped page")))
        return
      case "/slow":
        res.writeHead(200, { "content-type": "text/html" })
        res.write("<html>")
        return // never ends
      case "/hang":
        return // never answers
      case "/pdf":
        res.writeHead(200, { "content-type": "application/pdf" }).end("%PDF")
        return
      case "/image":
        res.writeHead(200, { "content-type": "image/png" }).end("png")
        return
      case "/no-type":
        res.writeHead(200).end(html("untyped"))
        return
      case "/latin1":
        res.writeHead(200, { "content-type": "text/html; charset=windows-1252" }).end(Buffer.from([0x3c, 0x74, 0x69, 0x74, 0x6c, 0x65, 0x3e, 0x43, 0x61, 0x66, 0xe9, 0x3c, 0x2f, 0x74, 0x69, 0x74, 0x6c, 0x65, 0x3e]))
        return
      default:
        res.writeHead(404, { "content-type": "text/html" }).end(html("Not found"))
    }
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  port = (server.address() as AddressInfo).port
})

afterAll(async () => {
  server.closeAllConnections()
  await new Promise<void>((resolve) => server.close(() => resolve()))
})

// Fake DNS for the tests. Unknown names fail like a real lookup would.
const dns: Record<string, ResolvedAddress[]> = {
  "public.test": [{ address: "127.0.0.1", family: 4 }],
  "metadata.test": [{ address: "169.254.169.254", family: 4 }],
  "private.test": [{ address: "10.0.0.5", family: 4 }],
  "mixed.test": [{ address: "127.0.0.1", family: 4 }, { address: "192.168.1.10", family: 4 }],
  "v6-loopback.test": [{ address: "::1", family: 6 }],
  "mapped.test": [{ address: "::ffff:169.254.169.254", family: 6 }],
}
let lookups: string[] = []
const resolve = async (host: string) => {
  lookups.push(host)
  const answer = dns[host]
  if (!answer) throw new Error("ENOTFOUND")
  return answer
}

// The local test server counts as public; everything else uses the real blocklist.
const testOptions = (extra: SafeFetchOptions = {}): SafeFetchOptions => ({
  resolve,
  isBlocked: (address) => address !== "127.0.0.1" && isBlockedAddress(address),
  allowedPorts: [port, 80, 443],
  ...extra,
})
const base = () => `http://public.test:${port}`

async function refusal(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    if (error instanceof FetchRefused) return error.reason
    throw error
  }
  throw new Error("Expected the fetch to be refused")
}

describe("safeFetchHtml: normal pages", () => {
  it("reads an HTML page through the pinned address and reports the final URL", async () => {
    lookups = []
    const page = await safeFetchHtml(`${base()}/page`, testOptions())
    expect(page.html).toContain("Hello page")
    expect(page.url).toBe(`${base()}/page`)
    // public.test only exists in the fake DNS: the request worked, so the connection used the
    // checked answer and did not look the name up again.
    expect(lookups).toEqual(["public.test"])
  })

  it("sends no cookies or credentials, and a plain user agent", async () => {
    await safeFetchHtml(`http://user:secret@public.test:${port}/page`, testOptions())
    expect(lastHeaders.cookie).toBeUndefined()
    expect(lastHeaders.authorization).toBeUndefined()
    expect(lastHeaders["user-agent"]).toMatch(/LinkVault/)
  })

  it("follows a few redirects, checking each hop", async () => {
    lookups = []
    const page = await safeFetchHtml(`${base()}/chain?n=4`, testOptions())
    expect(page.html).toContain("Hello page")
    expect(lookups).toHaveLength(5) // 4 redirecting requests plus the final page: one check per hop
  })

  it("decompresses gzip and decodes the declared charset", async () => {
    expect((await safeFetchHtml(`${base()}/gzip-ok`, testOptions())).html).toContain("Zipped page")
    expect((await safeFetchHtml(`${base()}/latin1`, testOptions())).html).toContain("Café")
  })
})

describe("safeFetchHtml: internal addresses are refused", () => {
  it("refuses loopback and private IP literals with the real blocklist", async () => {
    const real: SafeFetchOptions = { allowedPorts: [port, 80] }
    expect(await refusal(safeFetchHtml(`http://127.0.0.1:${port}/page`, real))).toBe("blocked_address")
    expect(await refusal(safeFetchHtml(`http://[::1]:${port}/page`, real))).toBe("blocked_address")
    expect(await refusal(safeFetchHtml("http://169.254.169.254/latest/meta-data/", real))).toBe("blocked_address")
    expect(await refusal(safeFetchHtml("http://10.0.0.1/", real))).toBe("blocked_address")
    expect(await refusal(safeFetchHtml("http://[::ffff:127.0.0.1]/", real))).toBe("blocked_address")
  })

  it("refuses localhost, which resolves to a loopback address", async () => {
    expect(await refusal(safeFetchHtml(`http://localhost:${port}/page`, { allowedPorts: [port] }))).toBe("blocked_address")
  })

  it("refuses names that resolve to internal addresses", async () => {
    for (const host of ["metadata.test", "private.test", "v6-loopback.test", "mapped.test"]) {
      expect(await refusal(safeFetchHtml(`http://${host}/`, testOptions())), host).toBe("blocked_address")
    }
  })

  it("refuses a name whose DNS answer mixes public and internal addresses", async () => {
    expect(await refusal(safeFetchHtml(`http://mixed.test:${port}/page`, testOptions()))).toBe("blocked_address")
  })

  it("refuses redirects to internal addresses, by IP or by name", async () => {
    expect(await refusal(safeFetchHtml(`${base()}/redirect?to=${encodeURIComponent("http://169.254.169.254/latest/meta-data/")}`, testOptions()))).toBe("blocked_address")
    expect(await refusal(safeFetchHtml(`${base()}/redirect?to=${encodeURIComponent("http://10.1.2.3/admin")}`, testOptions()))).toBe("blocked_address")
    expect(await refusal(safeFetchHtml(`${base()}/redirect?to=${encodeURIComponent("http://metadata.test/")}`, testOptions()))).toBe("blocked_address")
    expect(await refusal(safeFetchHtml(`${base()}/redirect?to=${encodeURIComponent("http://[::1]/")}`, testOptions()))).toBe("blocked_address")
  })
})

describe("safeFetchHtml: links and redirects that are not http(s)", () => {
  it("refuses non-http schemes", async () => {
    for (const url of ["file:///etc/passwd", "ftp://example.com/x", "gopher://example.com/", "javascript:alert(1)", "data:text/html,hi", "not a url"]) {
      expect(await refusal(safeFetchHtml(url, testOptions())), url).toBe("invalid_url")
    }
  })

  it("refuses redirects to non-http schemes", async () => {
    for (const to of ["file:///etc/passwd", "gopher://127.0.0.1:6379/_FLUSHALL", "ftp://example.com/"]) {
      expect(await refusal(safeFetchHtml(`${base()}/redirect?to=${encodeURIComponent(to)}`, testOptions())), to).toBe("invalid_url")
    }
  })

  it("refuses ports other than 80 and 443 by default", async () => {
    expect(await refusal(safeFetchHtml("http://example.com:8080/", { resolve }))).toBe("invalid_url")
    expect(await refusal(safeFetchHtml("https://example.com:22/", { resolve }))).toBe("invalid_url")
  })

  it("refuses overly long links", async () => {
    expect(await refusal(safeFetchHtml(`${base()}/page?q=${"a".repeat(2100)}`, testOptions()))).toBe("invalid_url")
  })

  it("stops after 5 redirects", async () => {
    expect((await safeFetchHtml(`${base()}/chain?n=5`, testOptions())).html).toContain("Hello page")
    expect(await refusal(safeFetchHtml(`${base()}/chain?n=6`, testOptions()))).toBe("too_many_redirects")
  })
})

describe("safeFetchHtml: size, time and content type limits", () => {
  it("refuses bodies over 2 MB, whether declared or streamed", async () => {
    expect(await refusal(safeFetchHtml(`${base()}/huge`, testOptions()))).toBe("too_large")
    expect(await refusal(safeFetchHtml(`${base()}/huge-declared`, testOptions()))).toBe("too_large")
  })

  it("counts the decompressed size, so a small gzip bomb is refused", async () => {
    expect(await refusal(safeFetchHtml(`${base()}/gzip-bomb`, testOptions()))).toBe("too_large")
  })

  it("gives up after the time limit, while connecting or while reading", async () => {
    const started = Date.now()
    expect(await refusal(safeFetchHtml(`${base()}/hang`, testOptions({ timeoutMs: 300 })))).toBe("timeout")
    expect(await refusal(safeFetchHtml(`${base()}/slow`, testOptions({ timeoutMs: 300 })))).toBe("timeout")
    expect(Date.now() - started).toBeLessThan(3000)
  })

  it("gives up when DNS is too slow", async () => {
    const slowDns = () => new Promise<ResolvedAddress[]>(() => {})
    expect(await refusal(safeFetchHtml("http://slow-dns.test/", { resolve: slowDns, timeoutMs: 200 }))).toBe("timeout")
  })

  it("reads only HTML", async () => {
    for (const path of ["/pdf", "/image", "/no-type"]) {
      expect(await refusal(safeFetchHtml(`${base()}${path}`, testOptions())), path).toBe("not_html")
    }
  })

  it("reports error statuses", async () => {
    expect(await refusal(safeFetchHtml(`${base()}/missing`, testOptions()))).toBe("http_error")
  })

  it("reports names that do not resolve", async () => {
    expect(await refusal(safeFetchHtml("http://does-not-exist.test/", testOptions()))).toBe("network")
  })
})
