import { describe, expect, it } from "vitest"
import { reminderInputSchema, reminderInstant } from "./reminders"

const now = new Date("2026-11-18T12:00:00Z")

describe("reminderInstant", () => {
  it("converts the user's local date and time to UTC", () => {
    expect(reminderInstant({ date: "2026-11-25", time: "09:00" }, "Europe/Amsterdam", now)).toEqual({ ok: true, remindAt: "2026-11-25T08:00:00.000Z" })
    expect(reminderInstant({ date: "2026-11-18", time: "08:00" }, "America/New_York", now)).toEqual({ ok: true, remindAt: "2026-11-18T13:00:00.000Z" })
  })

  it("refuses times in the past (with a minute of slack) and far in the future", () => {
    expect(reminderInstant({ date: "2026-11-18", time: "12:58" }, "Europe/Amsterdam", now)).toMatchObject({ ok: false }) // 11:58 UTC, 2 min ago
    expect(reminderInstant({ date: "2026-11-18", time: "12:59" }, "Europe/Amsterdam", now)).toMatchObject({ ok: true }) // 1 min ago: allowed
    expect(reminderInstant({ date: "2026-11-18", time: "13:00" }, "Europe/Amsterdam", now)).toMatchObject({ ok: true }) // exactly now
    expect(reminderInstant({ date: "2032-01-01", time: "09:00" }, "UTC", now)).toMatchObject({ ok: false })
  })

  it("refuses an unknown timezone instead of guessing", () => {
    expect(reminderInstant({ date: "2026-11-25", time: "09:00" }, "Mars/Base", now)).toMatchObject({ ok: false })
  })
})

describe("reminderInputSchema", () => {
  it("accepts a date and time, or null to remove", () => {
    expect(reminderInputSchema.safeParse({ date: "2026-11-25", time: "09:30" }).success).toBe(true)
    expect(reminderInputSchema.safeParse(null).success).toBe(true)
    expect(reminderInputSchema.safeParse({ date: "2026-02-30", time: "09:30" }).success).toBe(false)
    expect(reminderInputSchema.safeParse({ date: "2026-11-25", time: "9:30" }).success).toBe(false)
    expect(reminderInputSchema.safeParse({ date: "2026-11-25" }).success).toBe(false)
  })
})
