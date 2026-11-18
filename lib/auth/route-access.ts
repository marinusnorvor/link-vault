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

// Returns where to redirect, or null to let the request through.
export function redirectFor(pathname: string, signedIn: boolean): string | null {
  if (isApiPath(pathname)) return null
  if (!signedIn && !isPublicPath(pathname)) return "/login"
  if (signedIn && pathname === "/login") return "/"
  return null
}
