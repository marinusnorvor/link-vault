import { describe, expect, it } from "vitest"
import { displayNameSchema } from "./display-name"

describe("displayNameSchema", () => {
  it("trims the name", () => {
    expect(displayNameSchema.parse("  Ana Silva  ")).toBe("Ana Silva")
  })

  it("turns an empty or blank name into null", () => {
    expect(displayNameSchema.parse("")).toBeNull()
    expect(displayNameSchema.parse("   ")).toBeNull()
  })

  it("allows 100 characters and rejects 101", () => {
    expect(displayNameSchema.parse("a".repeat(100))).toBe("a".repeat(100))
    expect(displayNameSchema.parse(`  ${"a".repeat(100)}  `)).toBe("a".repeat(100))
    expect(displayNameSchema.safeParse("a".repeat(101)).success).toBe(false)
  })

  it("rejects non-strings", () => {
    expect(displayNameSchema.safeParse(42).success).toBe(false)
    expect(displayNameSchema.safeParse(null).success).toBe(false)
  })
})
