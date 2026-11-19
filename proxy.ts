import { NextResponse, type NextRequest } from "next/server"
import { redirectFor } from "@/lib/auth/route-access"
import { updateSession } from "@/lib/supabase/proxy"

// Runs before every matched request (Next.js 16 "proxy", formerly middleware).
// Refreshes the session cookie, then redirects based on sign-in state.
// This is a convenience guard: server code still checks the user itself, and
// row-level security protects the data either way.
export async function proxy(request: NextRequest) {
  const { response, userId } = await updateSession(request)
  const target = redirectFor(request.nextUrl.pathname, userId !== null, request.nextUrl.search)
  if (!target) return response

  const redirect = NextResponse.redirect(new URL(target, request.url))
  // Keep any refreshed session cookies on the redirect response.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
  return redirect
}

export const config = {
  // Skip Next.js internals and static files.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
}
