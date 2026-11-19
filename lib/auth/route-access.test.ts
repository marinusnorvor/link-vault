import { describe, expect, it } from "vitest"
import { isPublicPath, redirectFor } from "./route-access"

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
    expect(redirectFor("/applications", false)).toBe("/login")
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
    expect(redirectFor("/extension", false)).toBe("/login")
    expect(redirectFor("/downloads/link-vault-extension.zip", false)).toBe("/login")
    expect(redirectFor("/downloads/link-vault-extension.json", false)).toBe("/login")
  })

  it("never redirects API routes (they answer 401 themselves)", () => {
    expect(redirectFor("/api/metadata", false)).toBeNull()
    expect(redirectFor("/api/cron/reminders", false)).toBeNull()
    expect(redirectFor("/apix", false)).toBe("/login")
  })
})
