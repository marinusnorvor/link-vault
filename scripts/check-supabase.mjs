// Checks that .env.local points at a reachable Supabase project with a valid publishable key.
// Prints only non-secret facts. Run with: npm run check:supabase
import nextEnv from "@next/env"

nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error() {} })

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local")
  process.exit(1)
}

const response = await fetch(new URL("/auth/v1/settings", url), { headers: { apikey: key } })
if (!response.ok) {
  console.error(`Supabase answered with HTTP ${response.status}. Check the URL and the publishable key.`)
  process.exit(1)
}

const settings = await response.json()
console.log("Connected to Supabase Auth: yes")
console.log(`Email sign-in enabled: ${settings.external?.email === true ? "yes" : "no"}`)
console.log(`Open signup disabled: ${settings.disable_signup === true ? "yes" : "NO - disable it in the dashboard"}`)
