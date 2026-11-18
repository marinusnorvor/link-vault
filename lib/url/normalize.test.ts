import { describe, expect, it } from "vitest"
import { displayHost, normalizeUrl, parseHttpUrl } from "./normalize"

describe("normalizeUrl", () => {
  it("lowercases scheme and host but keeps the path's case", () => {
    expect(normalizeUrl("HTTPS://Example.COM/Path/To")).toBe("https://example.com/Path/To")
  })

  it("removes the fragment, default port, credentials and trailing slash", () => {
    expect(normalizeUrl("https://example.com:443/a/#section")).toBe("https://example.com/a")
    expect(normalizeUrl("http://example.com:80/")).toBe("http://example.com")
    expect(normalizeUrl("https://user:pw@example.com/a")).toBe("https://example.com/a")
    expect(normalizeUrl("https://example.com")).toBe("https://example.com")
  })

  it("strips tracking parameters and sorts the rest", () => {
    expect(normalizeUrl("https://example.com/a?utm_source=x&b=2&UTM_Medium=y&a=1&fbclid=z&gclid=q")).toBe("https://example.com/a?a=1&b=2")
    expect(normalizeUrl("https://example.com/a/?utm_source=x")).toBe("https://example.com/a")
  })

  it("treats tracking-only differences as the same link", () => {
    expect(normalizeUrl("https://www.nature.com/articles/x?utm_campaign=y#top")).toBe(normalizeUrl("https://www.nature.com/articles/x"))
  })

  it("keeps non-default ports and meaningful query parameters", () => {
    expect(normalizeUrl("https://example.com:8443/a?id=7")).toBe("https://example.com:8443/a?id=7")
  })

  it("refuses anything that is not an absolute http(s) URL", () => {
    for (const bad of ["javascript:alert(1)", "ftp://example.com", "example.com", "", "data:text/html,x", "file:///etc/passwd"]) {
      expect(normalizeUrl(bad)).toBeNull()
      expect(parseHttpUrl(bad)).toBeNull()
    }
  })
})

describe("displayHost", () => {
  it("shows the host without www", () => {
    expect(displayHost("https://www.nature.com/articles/x")).toBe("nature.com")
    expect(displayHost("not a url")).toBe("")
  })
})
