import { describe, expect, it } from "vitest"
import { initials, shownName, workspaceLabel } from "./profile-display"

describe("shownName", () => {
  it("uses the display name, or the email when there is none", () => {
    expect(shownName({ displayName: "Ana Silva", email: "ana@example.com" })).toBe("Ana Silva")
    expect(shownName({ displayName: null, email: "ana@example.com" })).toBe("ana@example.com")
    expect(shownName({ displayName: "   ", email: "ana@example.com" })).toBe("ana@example.com")
  })
})

describe("initials", () => {
  it("takes the first and last word of the name", () => {
    expect(initials({ displayName: "ana maria silva", email: "x@example.com" })).toBe("AS")
    expect(initials({ displayName: "Ana", email: "x@example.com" })).toBe("A")
  })

  it("falls back to the first letter of the email", () => {
    expect(initials({ displayName: null, email: "ana@example.com" })).toBe("A")
    expect(initials({ displayName: "  ", email: "ana@example.com" })).toBe("A")
  })
})

describe("workspaceLabel", () => {
  it("uses the first name, or a neutral label without a name", () => {
    expect(workspaceLabel({ displayName: "Ana Silva" })).toBe("Ana's workspace")
    expect(workspaceLabel({ displayName: "James" })).toBe("James' workspace")
    expect(workspaceLabel({ displayName: null })).toBe("Your workspace")
  })
})
