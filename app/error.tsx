"use client"

import { Button } from "@/components/ui/button"

// Shown when a page fails to load (for example, the database is unreachable).
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="flex min-h-screen items-center justify-center bg-background px-5">
    <div role="alert" className="max-w-sm rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
      <h1 className="text-lg font-semibold">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted-foreground">Your library could not be loaded. Check your connection and try again.</p>
      <Button type="button" onClick={reset} className="mt-5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Try again</Button>
    </div>
  </div>
}
