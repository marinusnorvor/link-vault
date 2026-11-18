// Runs the reminder job once against a running app, the way Supabase Cron does in production.
//   npm run reminders:run                    -> http://localhost:3000
//   npm run reminders:run -- https://...     -> another address
// Reads CRON_SECRET from .env.local and prints only the result counts (never the secret).
import nextEnv from "@next/env"

nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error() {} })

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "")
const secret = process.env.CRON_SECRET
if (!secret || secret.length < 32) {
  console.error("CRON_SECRET is missing or shorter than 32 characters in .env.local.")
  process.exit(1)
}

const response = await fetch(`${base}/api/cron/reminders`, { method: "POST", headers: { authorization: `Bearer ${secret}` } })
const body = await response.json().catch(() => ({}))
console.log(`HTTP ${response.status}`, body)
process.exit(response.ok ? 0 : 1)
