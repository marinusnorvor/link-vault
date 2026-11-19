"use client"

import { useEffect, useRef, useState } from "react"
import { BookmarkPlus, Check, Copy } from "lucide-react"
import { bookmarkletCode } from "@/lib/bookmarklet"

// A link to drag onto the bookmarks bar, plus a copy button for adding the bookmark by hand.
// React refuses to render `javascript:` addresses, so the address is set on the element directly.
export function BookmarkletButton() {
  const linkRef = useRef<HTMLAnchorElement>(null)
  const [hint, setHint] = useState("")

  useEffect(() => {
    linkRef.current?.setAttribute("href", bookmarkletCode(window.location.origin))
  }, [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(bookmarkletCode(window.location.origin))
      setHint("Copied. Create a new bookmark named “Save to Link Vault” and paste this as its address (URL).")
    } catch {
      setHint("Could not copy. Drag the button to your bookmarks bar instead.")
    }
  }

  return <div>
    <div className="flex flex-wrap items-center gap-2">
      <a ref={linkRef} href="#" draggable onClick={(event) => { event.preventDefault(); setHint("Drag this button onto your bookmarks bar instead of clicking it here.") }} className="inline-flex h-9 cursor-grab items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 active:cursor-grabbing dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200"><BookmarkPlus className="size-4" />Save to Link Vault</a>
      <button type="button" onClick={() => void copy()} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">{hint.startsWith("Copied") ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}Copy the code</button>
    </div>
    {hint && <p role="status" className="mt-2 text-xs text-muted-foreground">{hint}</p>}
  </div>
}
