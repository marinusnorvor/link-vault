import { describe, expect, it } from "vitest"
import { parsePrefill } from "./prefill"

describe("parsePrefill", () => {
  it("accepts an http(s) address and a title", () => {
    expect(parsePrefill({ add: "https://example.com/a?b=1", title: "  A   page\n title " })).toEqual({ url: "https://example.com/a?b=1", title: "A page title" })
    expect(parsePrefill({ add: "http://example.com" })).toEqual({ url: "http://example.com/", title: "" })
  })

  it("rejects anything that is not an absolute http(s) address", () => {
    for (const add of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,<script>alert(1)</script>", "file:///etc/passwd", "chrome://extensions", "ftp://example.com", "/relative", "example.com", "", "   "]) {
      expect(parsePrefill({ add, title: "x" }), add).toBeUndefined()
    }
  })

  it("rejects missing, repeated or overly long values", () => {
    expect(parsePrefill({})).toBeUndefined()
    expect(parsePrefill({ add: ["https://a.example", "https://b.example"] })).toBeUndefined()
    expect(parsePrefill({ add: `https://example.com/${"a".repeat(2048)}` })).toBeUndefined()
  })

  it("cuts the title to 500 characters and ignores a repeated title", () => {
    expect(parsePrefill({ add: "https://example.com", title: "t".repeat(600) })?.title).toHaveLength(500)
    expect(parsePrefill({ add: "https://example.com", title: ["a", "b"] })?.title).toBe("")
  })
})
