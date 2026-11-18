import { describe, expect, it } from "vitest"
import { daysBetween, deadlineFromDate, isValidDate, isValidTime, todayIn, utcToZoned, zonedToUtc } from "./zoned-time"

describe("zonedToUtc", () => {
  it("converts ordinary times in several zones", () => {
    expect(zonedToUtc("2026-01-15", "09:00", "UTC").toISOString()).toBe("2026-01-15T09:00:00.000Z")
    expect(zonedToUtc("2026-01-15", "09:00", "Europe/Amsterdam").toISOString()).toBe("2026-01-15T08:00:00.000Z") // winter, UTC+1
    expect(zonedToUtc("2026-07-15", "09:00", "Europe/Amsterdam").toISOString()).toBe("2026-07-15T07:00:00.000Z") // summer, UTC+2
    expect(zonedToUtc("2026-07-15", "09:00", "America/New_York").toISOString()).toBe("2026-07-15T13:00:00.000Z") // UTC-4
    expect(zonedToUtc("2026-03-01", "09:00", "Asia/Kolkata").toISOString()).toBe("2026-03-01T03:30:00.000Z") // UTC+5:30
    expect(zonedToUtc("2026-06-01", "12:00", "Pacific/Chatham").toISOString()).toBe("2026-05-31T23:15:00.000Z") // UTC+12:45
    expect(zonedToUtc("2026-06-01", "08:00", "Africa/Accra").toISOString()).toBe("2026-06-01T08:00:00.000Z")
  })

  it("crosses the date line correctly", () => {
    expect(zonedToUtc("2026-01-01", "00:30", "Pacific/Kiritimati").toISOString()).toBe("2025-12-31T10:30:00.000Z") // UTC+14
    expect(zonedToUtc("2026-01-01", "23:30", "Pacific/Pago_Pago").toISOString()).toBe("2026-01-02T10:30:00.000Z") // UTC-11
  })

  it("moves a skipped time (spring forward) past the gap", () => {
    // Amsterdam skips 02:00-03:00 on 2026-03-29.
    expect(zonedToUtc("2026-03-29", "02:30", "Europe/Amsterdam").toISOString()).toBe("2026-03-29T01:30:00.000Z")
    expect(utcToZoned("2026-03-29T01:30:00.000Z", "Europe/Amsterdam")).toEqual({ date: "2026-03-29", time: "03:30" })
  })

  it("picks the first occurrence of a repeated time (fall back)", () => {
    // Amsterdam repeats 02:00-03:00 on 2026-10-25; the first 02:30 is still summer time (UTC+2).
    expect(zonedToUtc("2026-10-25", "02:30", "Europe/Amsterdam").toISOString()).toBe("2026-10-25T00:30:00.000Z")
  })

  it("round-trips through utcToZoned", () => {
    for (const zone of ["UTC", "Europe/Amsterdam", "America/Los_Angeles", "Asia/Tokyo", "Australia/Adelaide", "America/Sao_Paulo"]) {
      for (const [date, time] of [["2026-02-10", "07:45"], ["2026-08-20", "23:59"], ["2026-12-31", "00:00"]]) {
        expect(utcToZoned(zonedToUtc(date, time, zone), zone), `${zone} ${date} ${time}`).toEqual({ date, time })
      }
    }
  })

  it("rejects invalid input", () => {
    expect(() => zonedToUtc("2026-02-30", "09:00", "UTC")).toThrow()
    expect(() => zonedToUtc("2026-01-01", "24:00", "UTC")).toThrow()
    expect(() => zonedToUtc("2026-01-01", "09:00", "Mars/Base")).toThrow()
  })
})

describe("deadlines and days", () => {
  it("stores a deadline as 23:59 on that day in the user's zone", () => {
    expect(deadlineFromDate("2026-12-15", "Europe/Amsterdam")).toBe("2026-12-15T22:59:00.000Z")
    expect(utcToZoned(deadlineFromDate("2026-12-15", "Asia/Tokyo"), "Asia/Tokyo").date).toBe("2026-12-15")
  })

  it("knows today's date in the user's zone", () => {
    const now = new Date("2026-11-18T23:30:00Z")
    expect(todayIn("UTC", now)).toBe("2026-11-18")
    expect(todayIn("Europe/Amsterdam", now)).toBe("2026-11-19")
    expect(todayIn("America/New_York", now)).toBe("2026-11-18")
  })

  it("counts calendar days", () => {
    expect(daysBetween("2026-11-18", "2026-11-25")).toBe(7)
    expect(daysBetween("2026-11-18", "2026-11-17")).toBe(-1)
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2) // across a DST change
  })

  it("validates dates and times", () => {
    expect(isValidDate("2024-02-29")).toBe(true)
    expect(isValidDate("2026-02-29")).toBe(false)
    expect(isValidTime("23:59")).toBe(true)
    expect(isValidTime("9:00")).toBe(false)
  })
})
