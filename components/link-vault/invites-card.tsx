"use client"

import { useState, useTransition } from "react"
import { Copy, Plus, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { createInvite, revokeInvite } from "@/app/shares/actions"
import type { InviteSummary } from "@/lib/types"

const STATE_STYLE: Record<InviteSummary["state"], { dot: string; label: string }> = {
  unused: { dot: "bg-emerald-500", label: "Unused" },
  used: { dot: "bg-indigo-500", label: "Used" },
  revoked: { dot: "bg-slate-300", label: "Revoked" },
  expired: { dot: "bg-slate-300", label: "Expired" },
}

function shortDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

// Settings, Invites: create a single-use link (shown once), see each invite's status, revoke.
export function InvitesCard({ invites, onChange, onCopy }: { invites: InviteSummary[]; onChange: (invites: InviteSummary[]) => void; onCopy: (value: string) => void }) {
  const [link, setLink] = useState("")
  const [error, setError] = useState("")
  const [pending, startTransition] = useTransition()
  const create = () => startTransition(async () => {
    setError("")
    const result = await createInvite()
    if (!result.ok) { setError(result.error); return }
    setLink(result.link)
    onChange([result.invite, ...invites])
  })
  const revoke = (id: string) => startTransition(async () => {
    const result = await revokeInvite(id)
    if (!result.ok) { setError(result.error); return }
    onChange(invites.map((invite) => (invite.id === id ? { ...invite, state: "revoked" } : invite)))
  })
  return <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader><div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Users className="size-4" /></div><CardTitle className="text-base">Invites</CardTitle><CardDescription>Link Vault is invite-only. Each link works once and expires after 7 days.</CardDescription></CardHeader><CardContent>
    <Button type="button" size="sm" onClick={create} disabled={pending} className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"><Plus data-icon="inline-start" />Create invite link</Button>
    {link && <div className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50/50 p-3 dark:border-indigo-900 dark:bg-indigo-950/30"><p className="text-[11px] text-muted-foreground">Your new invite link. Copy it now: it is shown only once.</p><div className="mt-1 flex items-center gap-2"><code className="min-w-0 flex-1 truncate text-xs text-indigo-700 dark:text-indigo-300">{link}</code><Button type="button" variant="ghost" size="icon-sm" aria-label="Copy invite link" onClick={() => onCopy(link)}><Copy /></Button></div></div>}
    {error && <p role="alert" className="mt-2 text-xs text-rose-600">{error}</p>}
    <div className="mt-5 flex flex-col divide-y divide-border/70">{invites.map((invite) => { const style = STATE_STYLE[invite.state]; return <div key={invite.id} className="flex items-center gap-3 py-2.5 text-xs"><span className={`size-2 shrink-0 rounded-full ${style.dot}`} /><span className="min-w-0 flex-1 text-muted-foreground">Created {shortDate(invite.createdAt)}{invite.state === "unused" && <> · expires {shortDate(invite.expiresAt)}</>}{invite.state === "used" && invite.usedAt && <> · used {shortDate(invite.usedAt)}</>}</span><span className="shrink-0 text-[11px] font-medium">{style.label}</span>{invite.state === "unused" && <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => revoke(invite.id)} className="h-7 rounded-lg px-2 text-[11px] text-muted-foreground">Revoke</Button>}</div> })}{invites.length === 0 && <p className="py-2 text-xs text-muted-foreground">No invites yet.</p>}</div>
  </CardContent></Card>
}
