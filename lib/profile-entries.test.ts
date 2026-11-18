import { describe, expect, it } from "vitest"
import { profileEntrySchema } from "./profile-entries"

describe("profileEntrySchema", () => {
  it("trims and accepts a normal answer; empty category becomes null", () => {
    expect(profileEntrySchema.parse({ label: " Bio ", body: " I study things. ", category: "" })).toEqual({ label: "Bio", body: "I study things.", category: null })
  })

  it("requires a title and an answer, with length limits", () => {
    expect(profileEntrySchema.safeParse({ label: " ", body: "x" }).success).toBe(false)
    expect(profileEntrySchema.safeParse({ label: "x", body: "  " }).success).toBe(false)
    expect(profileEntrySchema.safeParse({ label: "x".repeat(201), body: "y" }).success).toBe(false)
    expect(profileEntrySchema.safeParse({ label: "x", body: "y".repeat(20001) }).success).toBe(false)
  })
})
