// Safety checks shared by the RLS tests and the cleanup script.
// Pure functions only (no network), so they are unit-tested in `npm test`.
import { randomBytes } from "node:crypto"

// Only emails of exactly this shape are ever created or deleted by the RLS tests.
export const RLS_TEST_EMAIL_PATTERN = /^rls-test-[0-9a-f]{16}@example\.com$/

export function newRlsTestEmail() {
  return `rls-test-${randomBytes(8).toString("hex")}@example.com`
}

export function isRlsTestEmail(email) {
  return typeof email === "string" && RLS_TEST_EMAIL_PATTERN.test(email)
}

// Throws unless `url` is exactly https://<expectedRef>.supabase.co.
// This stops the tests from running against a project you did not name on purpose.
export function assertExpectedProject(url, expectedRef) {
  if (typeof expectedRef !== "string" || !/^[a-z0-9]{20}$/.test(expectedRef)) {
    throw new Error("SUPABASE_TEST_PROJECT_REF is missing or not a valid project ref (20 lowercase letters/digits).")
  }
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing or not a valid URL.")
  }
  const ok =
    parsed.protocol === "https:" &&
    parsed.hostname === `${expectedRef}.supabase.co` &&
    parsed.port === "" &&
    (parsed.pathname === "/" || parsed.pathname === "")
  if (!ok) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL does not match SUPABASE_TEST_PROJECT_REF. Refusing to run.")
  }
}
