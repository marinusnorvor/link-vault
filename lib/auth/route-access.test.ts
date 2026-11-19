import { describe, expect, it } from "vitest"
import { isPublicPath, loginPathFor, redirectFor, safeNextPath } from "./route-access"

describe("isPublicPath", () => {
  it("treats only sign-in, password reset and invite links as public", () => {
    expect(isPublicPath("/login")).toBe(true)
    expect(isPublicPath("/invite/abc123")).toBe(true)
    expect(isPublicPath("/")).toBe(false)
    expect(isPublicPath("/applications")).toBe(false)
    expect(isPublicPath("/login-other")).toBe(false)
    expect(isPublicPath("/invite")).toBe(false)
    expect(isPublicPath("/forgot-password")).toBe(true)
    expect(isPublicPath("/reset-password")).toBe(true)
    expect(isPublicPath("/reset-password-x")).toBe(false)
  })
})

describe("redirectFor", () => {
  it("sends signed-out visitors on private pages to /login", () => {
    expect(redirectFor("/", false)).toBe("/login")
    expect(redirectFor("/applications", false)).toBe("/login?next=%2Fapplications")
  })

  it("lets signed-out visitors open public pages", () => {
    expect(redirectFor("/login", false)).toBeNull()
    expect(redirectFor("/invite/abc123", false)).toBeNull()
  })

  it("sends signed-in users away from /login, but lets them finish a password reset", () => {
    expect(redirectFor("/login", true)).toBe("/")
    expect(redirectFor("/reset-password", true)).toBeNull()
  })

  it("lets signed-in users open private pages", () => {
    expect(redirectFor("/", true)).toBeNull()
    expect(redirectFor("/extension", true)).toBeNull()
    expect(redirectFor("/downloads/link-vault-extension.zip", true)).toBeNull()
  })

  it("keeps the extension page and its download signed-in only", () => {
    expect(isPublicPath("/extension")).toBe(false)
    expect(redirectFor("/extension", false)).toBe("/login?next=%2Fextension")
    expect(redirectFor("/downloads/link-vault-extension.zip", false, "?v=1.0.0")).toBe("/login?next=%2Fdownloads%2Flink-vault-extension.zip%3Fv%3D1.0.0")
    expect(redirectFor("/downloads/link-vault-extension.json", false)).toMatch(/^\/login\?next=/)
  })

  it("never redirects API routes (they answer 401 themselves)", () => {
    expect(redirectFor("/api/metadata", false)).toBeNull()
    expect(redirectFor("/api/cron/reminders", false)).toBeNull()
    expect(redirectFor("/apix", false)).toBe("/login?next=%2Fapix")
  })

  it("keeps the requested address through sign-in", () => {
    const login = redirectFor("/", false, "?add=https%3A%2F%2Fexample.com%2Fa&title=A")
    expect(login).toBe("/login?next=%2F%3Fadd%3Dhttps%253A%252F%252Fexample.com%252Fa%26title%3DA")
    const search = login!.slice("/login".length)
    expect(redirectFor("/login", true, search)).toBe("/?add=https%3A%2F%2Fexample.com%2Fa&title=A")
  })

  it("ignores an unsafe next parameter after sign-in", () => {
    expect(redirectFor("/login", true, "?next=https%3A%2F%2Fevil.example")).toBe("/")
    expect(redirectFor("/login", true, "?next=%2F%2Fevil.example")).toBe("/")
  })
})

describe("safeNextPath", () => {
  it("accepts paths on this site, with their query string", () => {
    expect(safeNextPath("/")).toBe("/")
    expect(safeNextPath("/extension?welcome=1")).toBe("/extension?welcome=1")
    expect(safeNextPath("/?add=https%3A%2F%2Fexample.com")).toBe("/?add=https%3A%2F%2Fexample.com")
    expect(safeNextPath("/a#fragment")).toBe("/a")
  })

  it("refuses anything that could lead to another website", () => {
    const hostile = ["https://evil.example/", "//evil.example", "/\\evil.example", "/\\/evil.example", "javascript:alert(1)", "evil.example", "/\tfoo", "/\nfoo", " /foo", "/..//evil.example", "/.//evil.example"]
    for (const value of hostile) expect(safeNextPath(value), value).toBeNull()
    // Encoded tricks stay a harmless path on this site.
    for (const value of ["/%2F%2Fevil.example", "/%0d%0aSet-Cookie:x", "/..//evil.example"]) {
      const result = safeNextPath(value)
      if (result !== null) expect(new URL(result, "https://app.example").origin).toBe("https://app.example")
    }
    expect(safeNextPath(undefined)).toBeNull()
    expect(safeNextPath(["/a"])).toBeNull()
  })

  it("never points back at sign-in pages or API routes", () => {
    expect(safeNextPath("/login")).toBeNull()
    expect(safeNextPath("/invite/abc")).toBeNull()
    expect(safeNextPath("/api/export")).toBeNull()
  })

  it("builds the sign-in address", () => {
    expect(loginPathFor("/")).toBe("/login")
    expect(loginPathFor("/extension")).toBe("/login?next=%2Fextension")
    expect(loginPathFor("//evil.example")).toBe("/login")
  })
})
