// Server only: sends email through Resend's HTTP API (no SDK needed).
// The idempotency key makes Resend refuse a second send of the same message for 24 hours, so a
// retry after an unclear failure can never deliver twice.

export type EmailMessage = { to: string; subject: string; html: string; text: string; idempotencyKey?: string }

// retryable: the message was certainly not accepted, or delivery is unknown but a retry is safe
// thanks to the idempotency key. Not retryable: Resend refused it for good (for example a bad
// address) or email is not configured.
export type SendResult = { ok: true; id: string | null } | { ok: false; retryable: boolean; error: string }

export type EmailConfig = { apiKey: string | undefined; from: string | undefined }

export function emailConfigFromEnv(): EmailConfig {
  return { apiKey: process.env.RESEND_API_KEY, from: process.env.EMAIL_FROM }
}

export async function sendEmail(message: EmailMessage, config: EmailConfig = emailConfigFromEnv(), fetchImpl: typeof fetch = fetch): Promise<SendResult> {
  if (!config.apiKey || !config.from) return { ok: false, retryable: false, error: "Email is not configured (RESEND_API_KEY, EMAIL_FROM)." }
  try {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        "content-type": "application/json",
        ...(message.idempotencyKey ? { "idempotency-key": message.idempotencyKey } : {}),
      },
      body: JSON.stringify({ from: config.from, to: [message.to], subject: message.subject, html: message.html, text: message.text }),
      signal: AbortSignal.timeout(10_000),
    })
    if (response.ok) {
      const body = (await response.json().catch(() => ({}))) as { id?: string }
      return { ok: true, id: body.id ?? null }
    }
    const retryable = response.status === 429 || response.status >= 500
    return { ok: false, retryable, error: `Resend answered HTTP ${response.status}.` }
  } catch {
    return { ok: false, retryable: true, error: "Could not reach Resend." }
  }
}

export function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;")
}
