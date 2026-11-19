import { describe, expect, it, vi } from "vitest"
import { bookmarkletCode } from "./bookmarklet"
import { parsePrefill } from "./items/prefill"

// Runs the bookmarklet's script with a fake page, the way the browser would when it is clicked.
function run(code: string, page: { href: string; title: string }) {
  const open = vi.fn()
  const alert = vi.fn()
  const script = code.slice("javascript:".length)
  new Function("location", "document", "window", "alert", script)({ href: page.href }, { title: page.title }, { open }, alert)
  return { open, alert }
}

describe("bookmarkletCode", () => {
  const code = bookmarkletCode("https://link-vault.example/settings")

  it("opens the app's Add link dialog with the page address and title, in a new tab", () => {
    const { open, alert } = run(code, { href: "https://news.example/story?id=7&utm_source=x#top", title: "A story & more" })
    expect(alert).not.toHaveBeenCalled()
    expect(open).toHaveBeenCalledTimes(1)
    const [address, target, features] = open.mock.calls[0]
    expect(target).toBe("_blank")
    expect(features).toBe("noopener")
    const url = new URL(address)
    expect(url.origin).toBe("https://link-vault.example")
    expect(url.pathname).toBe("/")
    expect(url.searchParams.get("add")).toBe("https://news.example/story?id=7&utm_source=x#top")
    expect(url.searchParams.get("title")).toBe("A story & more")
    // What the app then accepts on the server:
    expect(parsePrefill(Object.fromEntries(url.searchParams))).toEqual({ url: "https://news.example/story?id=7&utm_source=x#top", title: "A story & more" })
  })

  it("does nothing but explain on pages that are not web pages", () => {
    const { open, alert } = run(code, { href: "chrome://extensions/", title: "Extensions" })
    expect(open).not.toHaveBeenCalled()
    expect(alert).toHaveBeenCalledOnce()
  })

  it("keeps long titles short", () => {
    const { open } = run(code, { href: "https://example.com/", title: "t".repeat(2000) })
    expect(new URL(open.mock.calls[0][0]).searchParams.get("title")).toHaveLength(500)
  })

  it("only ever points at the app's own origin", () => {
    expect(bookmarkletCode("https://link-vault.example/a/b?c=d")).toContain('"https://link-vault.example"+')
    expect(() => bookmarkletCode("not a url")).toThrow()
  })
})
