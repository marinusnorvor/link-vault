import { describe, expect, it, vi } from "vitest"
import { sendEmail, type EmailMessage, type SendResult } from "@/lib/email/send"
import { reminderEmail } from "./email"
import { idempotencyKey, processDueReminders, type ClaimedReminder } from "./process"

const reminder = (overrides: Partial<ClaimedReminder> = {}): ClaimedReminder => ({
  reminder_id: "r1",
  item_id: "i1",
  remind_at: "2026-11-20T08:00:00.000Z",
  claimed_at: "2026-11-20T08:01:00.000Z",
  email: "owner@example.com",
  display_name: "Ana",
  timezone: "Europe/Amsterdam",
  email_reminders: true,
  title: "A paper",
  url: "https://example.com/paper",
  ...overrides,
})

function deps(claimed: ClaimedReminder[], sendResult: SendResult | ((message: EmailMessage) => SendResult) = { ok: true, id: "e1" }) {
  const sent: EmailMessage[] = []
  const released: [string, string][] = []
  return {
    sent,
    released,
    deps: {
      claim: vi.fn(async () => claimed),
      release: vi.fn(async (id: string, at: string) => { released.push([id, at]) }),
      send: vi.fn(async (message: EmailMessage) => { sent.push(message); return typeof sendResult === "function" ? sendResult(message) : sendResult }),
      siteUrl: "https://vault.example",
    },
  }
}

describe("processDueReminders", () => {
  it("sends each claimed reminder once, with an idempotency key", async () => {
    const run = deps([reminder(), reminder({ reminder_id: "r2", item_id: "i2", title: "Second" })])
    expect(await processDueReminders(run.deps)).toEqual({ claimed: 2, sent: 2, skipped: 0, released: 0, failed: 0 })
    expect(run.sent.map((m) => m.idempotencyKey)).toEqual([idempotencyKey(reminder()), idempotencyKey(reminder({ reminder_id: "r2" }))])
    expect(run.sent[0].to).toBe("owner@example.com")
    expect(run.deps.claim).toHaveBeenCalledTimes(1)
    expect(run.released).toEqual([])
  })

  it("does not email users who turned reminders off, and keeps the claim", async () => {
    const run = deps([reminder({ email_reminders: false }), reminder({ reminder_id: "r2", email: null })])
    expect(await processDueReminders(run.deps)).toMatchObject({ claimed: 2, sent: 0, skipped: 2 })
    expect(run.sent).toEqual([])
    expect(run.released).toEqual([])
  })

  it("releases the exact claim when a retry is safe, and not when the refusal is permanent", async () => {
    const retry = deps([reminder()], { ok: false, retryable: true, error: "503" })
    expect(await processDueReminders(retry.deps)).toMatchObject({ released: 1, sent: 0 })
    expect(retry.released).toEqual([["r1", "2026-11-20T08:01:00.000Z"]])

    const permanent = deps([reminder()], { ok: false, retryable: false, error: "422" })
    expect(await processDueReminders(permanent.deps)).toMatchObject({ failed: 1, released: 0 })
    expect(permanent.released).toEqual([])
  })

  it("does nothing when nothing is due", async () => {
    const run = deps([])
    expect(await processDueReminders(run.deps)).toEqual({ claimed: 0, sent: 0, skipped: 0, released: 0, failed: 0 })
    expect(run.deps.send).not.toHaveBeenCalled()
  })

  it("uses the same idempotency key for a retry of the same reminder, and a new one after rescheduling", () => {
    expect(idempotencyKey(reminder())).toBe(idempotencyKey(reminder({ claimed_at: "2026-11-20T08:06:00.000Z" })))
    expect(idempotencyKey(reminder())).not.toBe(idempotencyKey(reminder({ remind_at: "2026-11-21T08:00:00.000Z" })))
  })
})

describe("reminderEmail", () => {
  it("escapes everything that comes from the database", () => {
    const message = reminderEmail({ to: "a@example.com", name: "<b>Ana</b>", title: '<script>alert("x")</script>', url: 'https://example.com/?q="><img src=x>', itemId: "i1", remindAt: "2026-11-20T08:00:00Z", timeZone: "Europe/Amsterdam", siteUrl: "https://vault.example/" })
    expect(message.html).not.toContain("<script>")
    expect(message.html).not.toContain("<img src=x>")
    expect(message.html).not.toContain("<b>Ana</b>")
    expect(message.html).toContain("&lt;script&gt;")
    expect(message.html).toContain("https://vault.example/?item=i1")
    expect(message.subject).toBe('Reminder: <script>alert("x")</script>')
    expect(message.subject).not.toMatch(/[\r\n]/)
  })

  it("shows the time in the user's timezone", () => {
    const message = reminderEmail({ to: "a@example.com", name: null, title: "T", url: "https://example.com", itemId: "i1", remindAt: "2026-11-20T08:00:00Z", timeZone: "Europe/Amsterdam", siteUrl: "https://vault.example" })
    expect(message.text).toContain("November 20, 2026 at 9:00 AM")
    expect(message.text.startsWith("Hi,")).toBe(true)
  })
})

describe("sendEmail", () => {
  const config = { apiKey: "re_test", from: "Link Vault <vault@example.com>" }
  const message: EmailMessage = { to: "a@example.com", subject: "s", html: "<p>h</p>", text: "h", idempotencyKey: "k1" }
  const respond = (status: number, body: unknown = {}) => vi.fn(async () => new Response(JSON.stringify(body), { status }))

  it("sends with the idempotency key and reports the id", async () => {
    const fetchImpl = respond(200, { id: "email_1" })
    expect(await sendEmail(message, config, fetchImpl as unknown as typeof fetch)).toEqual({ ok: true, id: "email_1" })
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect((init.headers as Record<string, string>)["idempotency-key"]).toBe("k1")
  })

  it("treats rate limits, server errors and network errors as retryable, other refusals as final", async () => {
    expect(await sendEmail(message, config, respond(429) as unknown as typeof fetch)).toMatchObject({ ok: false, retryable: true })
    expect(await sendEmail(message, config, respond(503) as unknown as typeof fetch)).toMatchObject({ ok: false, retryable: true })
    expect(await sendEmail(message, config, respond(422) as unknown as typeof fetch)).toMatchObject({ ok: false, retryable: false })
    expect(await sendEmail(message, config, vi.fn(async () => { throw new Error("offline") }) as unknown as typeof fetch)).toMatchObject({ ok: false, retryable: true })
  })

  it("refuses to send without configuration", async () => {
    const fetchImpl = respond(200)
    expect(await sendEmail(message, { apiKey: undefined, from: undefined }, fetchImpl as unknown as typeof fetch)).toMatchObject({ ok: false, retryable: false })
    expect(fetchImpl).not.toHaveBeenCalled()
  })
})
