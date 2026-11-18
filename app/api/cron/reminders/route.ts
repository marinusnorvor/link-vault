// POST /api/cron/reminders: called every 5 minutes by Supabase Cron (pg_cron + pg_net).
// Protected by CRON_SECRET (Authorization: Bearer <secret>). Claims due reminders and emails them
// through Resend, each at most once (see lib/reminders/process.ts). Responds with counts only.
import { createHash, timingSafeEqual } from "node:crypto"
import { NextResponse } from "next/server"
import { sendEmail } from "@/lib/email/send"
import { processDueReminders, type ClaimedReminder } from "@/lib/reminders/process"
import { createAdminClient } from "@/lib/supabase/admin"

const BATCH = 50

function respond(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })
}

// Constant-time comparison, so the response time does not reveal how much of the secret matched.
function secretMatches(header: string | null, secret: string): boolean {
  const given = /^Bearer (.+)$/.exec(header ?? "")?.[1] ?? ""
  const digest = (value: string) => createHash("sha256").update(value).digest()
  return timingSafeEqual(digest(given), digest(secret))
}

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || secret.length < 32) return respond({ ok: false, error: "CRON_SECRET is not configured (at least 32 characters)." }, 503)
  if (!secretMatches(request.headers.get("authorization"), secret)) return respond({ ok: false, error: "Unauthorized." }, 401)

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  if (!siteUrl) return respond({ ok: false, error: "NEXT_PUBLIC_SITE_URL is not configured." }, 503)

  const admin = createAdminClient()
  try {
    const summary = await processDueReminders({
      siteUrl,
      claim: async () => {
        const { data, error } = await admin.rpc("claim_due_reminders", { p_limit: BATCH })
        if (error) throw new Error("Could not claim reminders.")
        return (data ?? []) as ClaimedReminder[]
      },
      release: async (id, claimedAt) => {
        await admin.rpc("release_reminder", { p_id: id, p_claimed_at: claimedAt })
      },
      send: (message) => sendEmail(message),
    })
    return respond({ ok: true, ...summary })
  } catch {
    return respond({ ok: false, error: "The reminder run failed." }, 500)
  }
}
