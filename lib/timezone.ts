import { z } from "zod"

// Returns the canonical IANA name (for example "Europe/Amsterdam") or null if unknown.
export function normalizeTimeZone(value: string): string | null {
  if (value.length === 0 || value.length > 64) return null
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: value }).resolvedOptions().timeZone
  } catch {
    return null
  }
}

// Accepts a known timezone name and outputs its canonical spelling.
export const timeZoneSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const zone = normalizeTimeZone(value)
    if (!zone) {
      ctx.addIssue({ code: "custom", message: "Unknown timezone." })
      return z.NEVER
    }
    return zone
  })

// Timezone names for a picker: UTC first, then the runtime's list.
export function timeZoneOptions(current?: string): string[] {
  const zones = Intl.supportedValuesOf("timeZone").filter((zone) => zone !== "UTC")
  const options = ["UTC", ...zones]
  if (current && !options.includes(current)) options.splice(1, 0, current)
  return options
}
