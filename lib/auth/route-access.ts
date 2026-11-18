// Which pages a visitor may open, depending on whether they are signed in.
// Everything is private except the login page and invite links.

export function isPublicPath(pathname: string): boolean {
  return pathname === "/login" || pathname.startsWith("/invite/")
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
