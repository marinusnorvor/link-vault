// Shared setup for the RLS tests (`npm run test:rls`) and the cleanup script
// (`npm run test:rls:cleanup`). Runs only on the developer's machine, never in the app.
// It reads keys from .env.local into this process and never prints them.
import { randomBytes } from "node:crypto"
import { existsSync } from "node:fs"
import { createClient } from "@supabase/supabase-js"
import { assertExpectedProject, isRlsTestEmail, newRlsTestEmail } from "./guard.mjs"

const noSession = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }

export function loadRlsEnv() {
  // Next's env loader skips .env.local during tests, so load it directly.
  if (existsSync(".env.local")) process.loadEnvFile(".env.local")

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  const secretKey = process.env.SUPABASE_SECRET_KEY

  assertExpectedProject(url, process.env.SUPABASE_TEST_PROJECT_REF)
  if (!publishableKey) throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set in .env.local.")
  if (!secretKey || !secretKey.startsWith("sb_secret_")) {
    throw new Error("SUPABASE_SECRET_KEY is not set in .env.local (expected a key starting with sb_secret_).")
  }
  return { url, publishableKey, secretKey }
}

// Admin client: bypasses RLS. Used only to create, inspect and delete test users.
export function adminClient(env) {
  return createClient(env.url, env.secretKey, noSession)
}

// A client that acts as a signed-out visitor, like the browser before login.
export function anonClient(env) {
  return createClient(env.url, env.publishableKey, noSession)
}

// Creates a confirmed test user (no email is sent) and returns a client signed in as them.
export async function createSignedInTestUser(env, admin) {
  const email = newRlsTestEmail()
  const password = randomBytes(24).toString("base64url")
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw new Error(`Could not create test user: ${error.message}`)
  const user = { id: data.user.id, email }

  const client = anonClient(env)
  const signIn = await client.auth.signInWithPassword({ email, password })
  if (signIn.error) {
    await deleteTestUser(admin, user.id)
    throw new Error(`Could not sign in as test user: ${signIn.error.message}`)
  }
  return { user, client }
}

// Deletes a user only after re-reading it and confirming its email is a test email.
export async function deleteTestUser(admin, userId) {
  const { data, error } = await admin.auth.admin.getUserById(userId)
  if (error || !data?.user) return { deleted: false, reason: "not found" }
  if (!isRlsTestEmail(data.user.email)) {
    throw new Error("Refusing to delete a user whose email is not an RLS test email.")
  }
  const result = await admin.auth.admin.deleteUser(userId)
  if (result.error) throw new Error(`Could not delete test user: ${result.error.message}`)
  return { deleted: true, email: data.user.email }
}

// Finds leftover test users (for example after a killed run).
export async function listLeftoverTestUsers(admin) {
  const found = []
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw new Error(`Could not list users: ${error.message}`)
    for (const user of data.users) if (isRlsTestEmail(user.email)) found.push(user)
    if (data.users.length < 1000) break
  }
  return found
}

// Signs the test user in through @supabase/ssr and returns a Cookie header for requests to the
// local dev server (smoke tests). Uses a one-time magic-link token generated with the admin
// client, so no email is sent.
export async function sessionCookieHeader(env, admin, email) {
  if (!isRlsTestEmail(email)) throw new Error("Session cookies are only created for RLS test users.")
  const { createServerClient } = await import("@supabase/ssr")
  const jar = new Map()
  const client = createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
    },
  })
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email })
  if (error) throw new Error(`Could not create a sign-in link: ${error.message}`)
  const verify = await client.auth.verifyOtp({ type: "magiclink", token_hash: data.properties.hashed_token })
  if (verify.error) throw new Error(`Could not sign in: ${verify.error.message}`)
  return [...jar].map(([name, value]) => `${name}=${value}`).join("; ")
}
