// Converting between a wall-clock date/time in a user's timezone and a UTC instant.
// Used for application deadlines (Milestone 4) and reminders (Milestone 6): the database stores
// UTC, the user types and reads times in their profile timezone.

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const TIME = /^(\d{2}):(\d{2})$/

type WallClock = { year: number; month: number; day: number; hour: number; minute: number; second: number }

function wallClock(instant: Date, timeZone: string): WallClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant)
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value)
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second") }
}

// How far the timezone's wall clock is ahead of UTC at this instant, in milliseconds.
function offsetAt(instant: number, timeZone: string): number {
  const clock = wallClock(new Date(instant), timeZone)
  const asUtc = Date.UTC(clock.year, clock.month - 1, clock.day, clock.hour, clock.minute, clock.second)
  return asUtc - Math.floor(instant / 1000) * 1000
}

export function isValidDate(value: string): boolean {
  const match = DATE.exec(value)
  if (!match) return false
  const [, y, m, d] = match.map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
}

export function isValidTime(value: string): boolean {
  const match = TIME.exec(value)
  return Boolean(match) && Number(match![1]) < 24 && Number(match![2]) < 60
}

// "2026-03-29" + "02:30" in "Europe/Amsterdam" -> the UTC instant. A wall time that does not
// exist (skipped by a daylight-saving change) moves forward by the size of the gap; an ambiguous
// one (repeated when clocks go back) resolves to the first occurrence.
export function zonedToUtc(date: string, time: string, timeZone: string): Date {
  if (!isValidDate(date) || !isValidTime(time)) throw new RangeError("Invalid date or time")
  const [y, m, d] = date.split("-").map(Number)
  const [hh, mm] = time.split(":").map(Number)
  const wall = Date.UTC(y, m - 1, d, hh, mm)
  // Try the offsets in force a day before and a day after; keep the candidates whose wall clock
  // really shows the requested time, and take the earliest (first occurrence when clocks go back).
  const DAY = 86_400_000
  const before = offsetAt(wall - DAY, timeZone)
  const after = offsetAt(wall + DAY, timeZone)
  const matches = (instant: number) => offsetAt(instant, timeZone) === wall - instant
  const candidates = [...new Set([wall - before, wall - after])].filter(matches).sort((p, q) => p - q)
  if (candidates.length) return new Date(candidates[0])
  // No match: the time was skipped (clocks went forward). Using the earlier offset lands just
  // after the gap, e.g. 02:30 becomes 03:30.
  return new Date(wall - before)
}

const pad = (n: number) => String(n).padStart(2, "0")

// UTC instant -> the date and time on the wall clock in that timezone.
export function utcToZoned(instant: Date | string, timeZone: string): { date: string; time: string } {
  const clock = wallClock(typeof instant === "string" ? new Date(instant) : instant, timeZone)
  return { date: `${clock.year}-${pad(clock.month)}-${pad(clock.day)}`, time: `${pad(clock.hour)}:${pad(clock.minute)}` }
}

export function todayIn(timeZone: string, now: Date = new Date()): string {
  return utcToZoned(now, timeZone).date
}

// Calendar days from one YYYY-MM-DD to another (negative when `to` is earlier).
export function daysBetween(from: string, to: string): number {
  const toUtc = (value: string) => {
    const [y, m, d] = value.split("-").map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000)
}

// Deadlines are entered as a date and stored as 23:59 on that day in the user's timezone.
export const DEADLINE_TIME = "23:59"

export function deadlineFromDate(date: string, timeZone: string): string {
  return zonedToUtc(date, DEADLINE_TIME, timeZone).toISOString()
}
