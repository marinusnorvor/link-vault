// Which pages a visitor may open, depending on whether they are signed in.
// Everything is private except the login page and invite links.

export function isPublicPath(pathname: string): boolean {
  return pathname === "/login" || pathname.startsWith("/invite/")
}

// Returns where to redirect, or null to let the request through.
export function redirectFor(pathname: string, signedIn: boolean): string | null {
  if (!signedIn && !isPublicPath(pathname)) return "/login"
  if (signedIn && pathname === "/login") return "/"
  return null
}
