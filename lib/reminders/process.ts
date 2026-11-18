// One run of the reminder job: claim due reminders, then send each one at most once.
// The claim (sent_at set first, in the database) prevents two runs from sending the same
// reminder. If Resend clearly did not accept a message, the claim is released so a later run
// retries; the idempotency key keeps that retry from ever delivering twice.
import type { EmailMessage, SendResult } from "@/lib/email/send"
import { reminderEmail } from "./email"

export type ClaimedReminder = {
  reminder_id: string
  item_id: string
  remind_at: string
  claimed_at: string
  email: string | null
  display_name: string | null
  timezone: string
  email_reminders: boolean
  title: string
  url: string
}

export type ReminderJobDeps = {
  claim: () => Promise<ClaimedReminder[]>
  release: (id: string, claimedAt: string) => Promise<void>
  send: (message: EmailMessage) => Promise<SendResult>
  siteUrl: string
}

export type ReminderJobSummary = { claimed: number; sent: number; skipped: number; released: number; failed: number }

export function idempotencyKey(reminder: Pick<ClaimedReminder, "reminder_id" | "remind_at">): string {
  return `reminder-${reminder.reminder_id}-${new Date(reminder.remind_at).getTime()}`
}

export async function processDueReminders(deps: ReminderJobDeps): Promise<ReminderJobSummary> {
  const summary: ReminderJobSummary = { claimed: 0, sent: 0, skipped: 0, released: 0, failed: 0 }
  const reminders = await deps.claim()
  summary.claimed = reminders.length
  for (const reminder of reminders) {
    // The user turned reminder emails off (or has no email): stay claimed, send nothing.
    if (!reminder.email_reminders || !reminder.email) {
      summary.skipped++
      continue
    }
    const message = reminderEmail({
      to: reminder.email,
      name: reminder.display_name,
      title: reminder.title,
      url: reminder.url,
      itemId: reminder.item_id,
      remindAt: reminder.remind_at,
      timeZone: reminder.timezone,
      siteUrl: deps.siteUrl,
    })
    const result = await deps.send({ ...message, idempotencyKey: idempotencyKey(reminder) })
    if (result.ok) {
      summary.sent++
    } else if (result.retryable) {
      await deps.release(reminder.reminder_id, reminder.claimed_at)
      summary.released++
    } else {
      summary.failed++
    }
  }
  return summary
}
