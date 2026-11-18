import { describe, expect, it } from "vitest"
import { normalizeTimeZone, timeZoneOptions, timeZoneSchema } from "./timezone"

describe("normalizeTimeZone", () => {
  it("accepts known zones and returns the canonical name", () => {
    expect(normalizeTimeZone("Europe/Amsterdam")).toBe("Europe/Amsterdam")
    expect(normalizeTimeZone("europe/amsterdam")).toBe("Europe/Amsterdam")
    expect(normalizeTimeZone("UTC")).toBe("UTC")
  })

  it("rejects unknown, empty and oversized values", () => {
    expect(normalizeTimeZone("Mars/Olympus_Mons")).toBeNull()
    expect(normalizeTimeZone("")).toBeNull()
    expect(normalizeTimeZone("Europe/" + "x".repeat(80))).toBeNull()
    expect(normalizeTimeZone("'; drop table profiles; --")).toBeNull()
  })
})

describe("timeZoneSchema", () => {
  it("trims and normalizes valid input", () => {
    expect(timeZoneSchema.parse("  europe/amsterdam ")).toBe("Europe/Amsterdam")
  })

  it("fails on invalid input", () => {
    expect(timeZoneSchema.safeParse("Nowhere/Land").success).toBe(false)
    expect(timeZoneSchema.safeParse(42).success).toBe(false)
  })
})

describe("timeZoneOptions", () => {
  it("lists UTC first, then other zones, and keeps the current value", () => {
    const options = timeZoneOptions()
    expect(options[0]).toBe("UTC")
    expect(options).toContain("Europe/Amsterdam")
    expect(options.filter((zone) => zone === "UTC")).toHaveLength(1)
    expect(timeZoneOptions("Etc/GMT+5")).toContain("Etc/GMT+5")
  })
})
