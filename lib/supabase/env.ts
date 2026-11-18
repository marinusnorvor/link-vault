// Public Supabase settings. These are safe in the browser: the publishable key only
// allows what row-level security permits. Each variable is read by its full name so
// Next.js can inline it into browser code.
export function supabaseUrl(): string {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!value) throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set. Add it to .env.local.")
  return value
}

export function supabasePublishableKey(): string {
  const value = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!value) throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set. Add it to .env.local.")
  return value
}
