// Which pages a visitor may open, depending on whether they are signed in.
// Everything is private except sign-in, password reset and invite links.

const PUBLIC_PAGES = new Set(["/login", "/forgot-password", "/reset-password"])

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PAGES.has(pathname) || pathname.startsWith("/invite/")
}

// API routes check the user themselves and answer 401 as JSON, so they are never redirected.
export function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/")
}

const BASE = "https://linkvault.invalid"

// Where to send someone after they sign in (`/login?next=...`). Only paths on this site are
// accepted, so the parameter can never send people to another website. Returns the path with
// its query string (no fragment), or null when the value is unsafe.
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length === 0 || value.length > 4096) return null
  // Browsers read "//host" and "/\host" as another website; control characters have no place here.
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) return null
  let url: URL
  try {
    url = new URL(value, BASE)
  } catch {
    return null
  }
  if (url.origin !== BASE) return null
  // Never back to the sign-in pages themselves (that would loop) or to API routes.
  if (isPublicPath(url.pathname) || isApiPath(url.pathname)) return null
  const path = `${url.pathname}${url.search}`
  // Normalizing can turn "/..//host" into "//host", so check the result again.
  return path.startsWith("//") || path.includes("\\") ? null : path
}

// The sign-in address that brings the visitor back to `path` (with its query) afterwards.
export function loginPathFor(path: string): string {
  const next = safeNextPath(path)
  return next && next !== "/" ? `/login?next=${encodeURIComponent(next)}` : "/login"
}

// Returns where to redirect, or null to let the request through.
// `search` is the query string including "?" (or ""), so a signed-out visitor returns to the
// exact address they asked for, for example a bookmarklet's `/?add=...`.
export function redirectFor(pathname: string, signedIn: boolean, search = ""): string | null {
  if (isApiPath(pathname)) return null
  if (!signedIn && !isPublicPath(pathname)) return loginPathFor(`${pathname}${search}`)
  if (signedIn && pathname === "/login") return safeNextPath(new URLSearchParams(search).get("next")) ?? "/"
  return null
}
