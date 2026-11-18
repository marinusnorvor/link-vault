// GET /api/export: the signed-in user's whole library as a CSV download. Read as the user (RLS),
// streamed line by line, with formula-injection protection on every cell (lib/export.ts).
import { NextResponse } from "next/server"
import { exportLines } from "@/lib/export"
import { createClient } from "@/lib/supabase/server"
import { APPLICATION_SELECT, ITEM_SELECT, applicationFromRow, itemFromRow } from "@/lib/types"

export async function GET() {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (typeof userId !== "string") return NextResponse.json({ ok: false, error: "Sign in to export your library." }, { status: 401 })

  const [items, applications, profile] = await Promise.all([
    supabase.from("items").select(ITEM_SELECT).order("created_at", { ascending: false }),
    supabase.from("applications").select(APPLICATION_SELECT),
    supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle(),
  ])
  if (items.error || applications.error) return NextResponse.json({ ok: false, error: "Could not export your library." }, { status: 500 })

  const lines = exportLines(items.data.map(itemFromRow), applications.data.map(applicationFromRow), profile.data?.timezone ?? "UTC")
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode("﻿")) // byte order mark: Excel then reads UTF-8 correctly
    },
    pull(controller) {
      const next = lines.next()
      if (next.done) controller.close()
      else controller.enqueue(encoder.encode(`${next.value}\r\n`))
    },
  })
  const date = new Date().toISOString().slice(0, 10)
  return new NextResponse(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="link-vault-${date}.csv"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  })
}
