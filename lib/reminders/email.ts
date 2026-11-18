// The reminder email. Every value from the database is escaped before it goes into HTML.
import { escapeHtml, type EmailMessage } from "@/lib/email/send"

export type ReminderEmailInput = {
  to: string
  name: string | null
  title: string
  url: string
  itemId: string
  remindAt: string
  timeZone: string
  siteUrl: string
}

function oneLine(value: string, max: number): string {
  const text = value.replace(/\s+/g, " ").trim()
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function formatWhen(remindAt: string, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone, dateStyle: "long", timeStyle: "short" }).format(new Date(remindAt))
  } catch {
    return new Date(remindAt).toUTCString()
  }
}

export function reminderEmail(input: ReminderEmailInput): EmailMessage {
  const title = oneLine(input.title, 200)
  const appLink = `${input.siteUrl.replace(/\/$/, "")}/?item=${encodeURIComponent(input.itemId)}`
  const greeting = input.name ? `Hi ${oneLine(input.name, 100)},` : "Hi,"
  const when = formatWhen(input.remindAt, input.timeZone)
  const text = [
    greeting,
    "",
    "You asked Link Vault to remind you to review this link:",
    "",
    title,
    input.url,
    "",
    `Open it in Link Vault: ${appLink}`,
    "",
    `Reminder set for ${when}. You can turn reminder emails off in Link Vault's Settings.`,
  ].join("\n")
  const html = `<!doctype html><html><body style="margin:0;background:#f6f6fa;font-family:-apple-system,Segoe UI,Arial,sans-serif;color:#1c1c28">
<div style="max-width:520px;margin:0 auto;padding:32px 20px">
<p style="font-size:14px;margin:0 0 16px">${escapeHtml(greeting)}</p>
<p style="font-size:14px;margin:0 0 16px">You asked Link Vault to remind you to review this link:</p>
<div style="background:#ffffff;border:1px solid #e4e4ee;border-radius:12px;padding:16px;margin:0 0 20px">
<p style="font-size:16px;font-weight:600;margin:0 0 6px"><a href="${escapeHtml(input.url)}" style="color:#1c1c28;text-decoration:none">${escapeHtml(title)}</a></p>
<p style="font-size:12px;margin:0;color:#6b6b80;word-break:break-all">${escapeHtml(input.url)}</p>
</div>
<p style="margin:0 0 24px"><a href="${escapeHtml(appLink)}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 16px;border-radius:8px">Open in Link Vault</a></p>
<p style="font-size:12px;color:#6b6b80;margin:0">Reminder set for ${escapeHtml(when)}. You can turn reminder emails off in Link Vault's Settings.</p>
</div></body></html>`
  return { to: input.to, subject: `Reminder: ${title}`.slice(0, 200), html, text }
}
