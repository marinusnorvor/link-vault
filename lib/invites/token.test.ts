import { describe, expect, it } from "vitest"
import { generateInviteToken, hashInviteToken, inviteState, isInviteToken } from "./token"

describe("invite tokens", () => {
  it("generates a 256-bit URL-safe token and stores only its SHA-256 hash", () => {
    const { token, hash } = generateInviteToken()
    expect(isInviteToken(token)).toBe(true)
    expect(token).toHaveLength(43)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hash).toBe(hashInviteToken(token))
    expect(hash).not.toContain(token)
  })

  it("generates a different token every time", () => {
    const tokens = new Set(Array.from({ length: 100 }, () => generateInviteToken().token))
    expect(tokens.size).toBe(100)
  })

  it("rejects anything that is not a token before touching the database", () => {
    for (const value of ["", "short", "a".repeat(44), "a".repeat(42) + "!", "../../etc/passwd", null, 42]) {
      expect(isInviteToken(value)).toBe(false)
    }
  })
})

describe("inviteState", () => {
  const now = new Date("2026-11-18T12:00:00Z")
  it("shows unused invites past their expiry as expired", () => {
    expect(inviteState({ status: "unused", expires_at: "2026-11-25T12:00:00Z" }, now)).toBe("unused")
    expect(inviteState({ status: "unused", expires_at: "2026-11-18T12:00:00Z" }, now)).toBe("expired")
    expect(inviteState({ status: "used", expires_at: "2026-11-01T00:00:00Z" }, now)).toBe("used")
    expect(inviteState({ status: "revoked", expires_at: "2026-11-25T00:00:00Z" }, now)).toBe("revoked")
  })
})
