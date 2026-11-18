import { describe, expect, it } from "vitest"
import { assertExpectedProject, isRlsTestEmail, newRlsTestEmail } from "./guard.mjs"

const REF = "abcdefghij0123456789"

describe("RLS test email pattern", () => {
  it("generates emails that match the pattern, different each time", () => {
    const a = newRlsTestEmail()
    const b = newRlsTestEmail()
    expect(isRlsTestEmail(a)).toBe(true)
    expect(isRlsTestEmail(b)).toBe(true)
    expect(a).not.toBe(b)
  })

  it("rejects anything that is not exactly rls-test-<16 hex>@example.com", () => {
    for (const email of [
      "owner@gmail.com",
      "rls-test-@example.com",
      "rls-test-0123456789abcdef@example.org",
      "rls-test-0123456789ABCDEF@example.com",
      "rls-test-0123456789abcdef0@example.com",
      "xrls-test-0123456789abcdef@example.com",
      "rls-test-0123456789abcdef@example.com.evil.io",
      "rls-test-0123456789abcdef@sub.example.com",
      "",
      undefined,
      null,
    ]) {
      expect(isRlsTestEmail(email)).toBe(false)
    }
    expect(isRlsTestEmail("rls-test-0123456789abcdef@example.com")).toBe(true)
  })
})

describe("assertExpectedProject", () => {
  it("accepts the exact project URL", () => {
    expect(() => assertExpectedProject(`https://${REF}.supabase.co`, REF)).not.toThrow()
    expect(() => assertExpectedProject(`https://${REF}.supabase.co/`, REF)).not.toThrow()
  })

  it("refuses other projects, look-alike hosts and missing values", () => {
    const refuse = [
      [`https://zzzzzzzzzz0123456789.supabase.co`, REF],
      [`https://${REF}.supabase.co.evil.io`, REF],
      [`https://evil.io/${REF}.supabase.co`, REF],
      [`http://${REF}.supabase.co`, REF],
      [`https://${REF}.supabase.co:8443`, REF],
      [`http://127.0.0.1:54321`, REF],
      [`https://${REF}.supabase.co`, undefined],
      [`https://${REF}.supabase.co`, ""],
      [`https://${REF}.supabase.co`, "short"],
      [undefined, REF],
      ["not a url", REF],
    ] as const
    for (const [url, ref] of refuse) {
      expect(() => assertExpectedProject(url, ref)).toThrow()
    }
  })
})
