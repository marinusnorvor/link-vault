// Invite tokens: 32 random bytes (256 bits) in base64url. Only the SHA-256 hash is stored; the
// raw token exists only in the link shown once to the person who created the invite.
import { createHash, randomBytes } from "node:crypto"

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{43}$/

export function isInviteToken(value: unknown): value is string {
  return typeof value === "string" && TOKEN_SHAPE.test(value)
}

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

export function generateInviteToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url")
  return { token, hash: hashInviteToken(token) }
}

export type InviteState = "unused" | "used" | "revoked" | "expired"

// An unused invite past its expiry date shows as expired.
export function inviteState(row: { status: "unused" | "used" | "revoked"; expires_at: string }, now: Date = new Date()): InviteState {
  if (row.status === "unused" && new Date(row.expires_at).getTime() <= now.getTime()) return "expired"
  return row.status
}
