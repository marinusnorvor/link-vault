// Shared JSON responses for the extension API. Nothing here is cached.
import { NextResponse } from "next/server"

const headers = { "cache-control": "no-store" }

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers })
}

export function unauthorized() {
  return json({ ok: false, error: "Sign in again in the extension." }, 401)
}
