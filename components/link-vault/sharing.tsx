"use client"

import { useState, useTransition } from "react"
import { ArrowUpRight, Check, CheckCircle2, Copy, ExternalLink, Search, Share2, UserPlus, Users, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { ItemImage } from "@/components/link-vault/item-image"
import { siteLabel } from "@/components/link-vault/library-view"
import { createInvite, findRecipient, sendShare, type Recipient } from "@/app/shares/actions"
import { ITEM_TYPE_LABELS, type Item, type Share } from "@/lib/types"
import { displayHost } from "@/lib/url/normalize"

// Send a link to another Link Vault user (exact email or username), or invite someone new.
export function ShareLinkDialog({ open, onOpenChange, item, onSent, onToast }: { open: boolean; onOpenChange: (open: boolean) => void; item?: Item; onSent: (share: Share) => void; onToast: (message: string) => void }) {
  const [query, setQuery] = useState("")
  const [recipient, setRecipient] = useState<Recipient>()
  const [notFound, setNotFound] = useState(false)
  const [message, setMessage] = useState("")
  const [includeNote, setIncludeNote] = useState(false)
  const [error, setError] = useState("")
  const [sentTo, setSentTo] = useState("")
  const [inviteLink, setInviteLink] = useState("")
  const [pending, startTransition] = useTransition()
  const reset = () => { setQuery(""); setRecipient(undefined); setNotFound(false); setMessage(""); setIncludeNote(false); setError(""); setSentTo(""); setInviteLink("") }
  const close = (value: boolean) => { if (!value) reset(); onOpenChange(value) }
  const copy = async (value: string, toast: string) => { try { await navigator.clipboard.writeText(value) } catch { /* Clipboard may be unavailable. */ } onToast(toast) }

  const find = () => startTransition(async () => {
    setError(""); setRecipient(undefined); setNotFound(false); setInviteLink("")
    const result = await findRecipient(query)
    if (result.ok) setRecipient(result.recipient)
    else { setNotFound(Boolean(result.notFound)); setError(result.notFound ? "" : result.error) }
  })
  const send = () => startTransition(async () => {
    if (!item || !recipient) return
    const result = await sendShare({ itemId: item.id, recipientId: recipient.id, message, includeNote })
    if (!result.ok) { setError(result.error); return }
    setSentTo(recipient.name)
    onSent(result.share)
  })
  const invite = () => startTransition(async () => {
    const result = await createInvite()
    if (result.ok) setInviteLink(result.link)
    else setError(result.error)
  })

  return <Dialog open={open} onOpenChange={close}><DialogContent className="sm:max-w-[480px]"><DialogHeader><div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Share2 className="size-5" /></div><DialogTitle>{sentTo ? "Your link is on its way" : "Share a good find"}</DialogTitle><DialogDescription>{sentTo ? "It will show up in their Shared with me inbox." : "Send this link to someone who uses Link Vault."}</DialogDescription></DialogHeader>
    {item && <div className="flex items-center gap-3 rounded-xl border border-border/75 bg-muted/30 p-3"><span className="size-12 shrink-0 overflow-hidden rounded-lg"><ItemImage src={item.imageUrl} title={item.title} url={item.url} letterClassName="text-lg" /></span><div className="min-w-0"><p className="truncate text-sm font-semibold">{item.title}</p><p className="mt-1 truncate text-xs text-muted-foreground">{siteLabel(item)}</p></div></div>}
    {sentTo ? <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"><CheckCircle2 className="mb-2 size-5" />Shared with {sentTo}. You can find it in the Sent by you tab.</div> : <>
      <form className="flex flex-col gap-2 text-xs font-medium" onSubmit={(event) => { event.preventDefault(); find() }}><label htmlFor="share-recipient">Send to</label><div className="flex gap-2"><input id="share-recipient" value={query} onChange={(event) => { setQuery(event.target.value); setRecipient(undefined); setNotFound(false); setError("") }} maxLength={254} placeholder="Their email or username" autoComplete="off" className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-sm font-normal outline-none focus:border-indigo-400" /><Button type="submit" variant="outline" size="sm" disabled={pending || !query.trim()} className="h-9 rounded-lg"><Search data-icon="inline-start" />Find</Button></div><span className="text-[10px] font-normal text-muted-foreground">Exact email or username only.</span></form>
      {recipient && <div className="-mt-1 flex items-center gap-3 rounded-lg bg-indigo-50 px-2.5 py-2 ring-1 ring-indigo-200 dark:bg-indigo-950/50 dark:ring-indigo-900"><span className="flex size-8 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-semibold text-indigo-800">{Array.from(recipient.name)[0]?.toUpperCase()}</span><span className="min-w-0 flex-1 truncate text-xs font-medium">{recipient.name}</span><Check className="size-4 text-indigo-600" /></div>}
      {notFound && <div className="-mt-1 rounded-lg border border-dashed border-border p-3 text-xs"><p className="text-muted-foreground">No Link Vault account matches that. Invite them instead: they can sign up with this single-use link.</p>{inviteLink ? <div className="mt-2 flex items-center gap-2"><code className="min-w-0 flex-1 truncate text-indigo-700 dark:text-indigo-300">{inviteLink}</code><Button type="button" variant="ghost" size="icon-sm" aria-label="Copy invite link" onClick={() => void copy(inviteLink, "Invite link copied")}><Copy /></Button></div> : <Button type="button" variant="outline" size="sm" disabled={pending} onClick={invite} className="mt-2 rounded-lg"><UserPlus data-icon="inline-start" />Create an invite link</Button>}</div>}
      <label className="flex flex-col gap-2 text-xs font-medium">Add a message <span className="text-[10px] font-normal text-muted-foreground">Optional</span><Textarea value={message} onChange={(event) => setMessage(event.target.value)} maxLength={1000} rows={2} placeholder="Thought you might like this..." className="resize-none" /></label>
      {item?.note && <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={includeNote} onChange={(event) => setIncludeNote(event.target.checked)} className="size-4 accent-indigo-600" />Include my private note</label>}
      {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}
    </>}
    <DialogFooter className="mt-1 sm:justify-between">{!sentTo && item && <Button type="button" variant="outline" onClick={() => void copy(item.url, "Link copied to clipboard")} className="rounded-lg"><Copy data-icon="inline-start" />Copy link instead</Button>}<div className="flex gap-2">{sentTo ? <Button type="button" onClick={() => close(false)} className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Done</Button> : <><Button type="button" variant="outline" onClick={() => close(false)}>Cancel</Button><Button type="button" disabled={!recipient || pending} onClick={send} className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">{pending && recipient ? "Sending…" : "Send link"}<ArrowUpRight data-icon="inline-end" /></Button></>}</div></DialogFooter>
  </DialogContent></Dialog>
}

function SectionHeading({ eyebrow, title, description, trailing }: { eyebrow: string; title: string; description: string; trailing?: React.ReactNode }) {
  return <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="mb-2 text-xs font-medium text-indigo-600 dark:text-indigo-300">{eyebrow}</div><h1 className="text-3xl font-semibold tracking-[-0.045em] sm:text-[34px]">{title}</h1><p className="mt-2 text-sm text-muted-foreground">{description}</p></div>{trailing}</div>
}

function timeAgo(value: string) {
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

const STATUS_LABEL = { pending: "Waiting", accepted: "Added to library", declined: "Declined" } as const

function SharedCard({ share, onAccept, onDecline, onOpenItem, pending }: { share: Share; onAccept?: () => void; onDecline?: () => void; onOpenItem?: () => void; pending?: boolean }) {
  const site = share.link.siteName || displayHost(share.link.url)
  return <Card className="overflow-hidden border-border/75 bg-card p-0 shadow-sm shadow-slate-900/[0.02]">
    <div className="relative h-36 overflow-hidden bg-muted"><ItemImage src={share.link.imageUrl} title={share.link.title} url={share.link.url} /><Badge variant="outline" className="absolute bottom-3 left-3 border-white/50 bg-white/90 text-slate-700 backdrop-blur-sm">{ITEM_TYPE_LABELS[share.link.type]}</Badge></div>
    <CardContent className="p-4">
      <div className="mb-2 flex items-center gap-2 text-[11px] text-muted-foreground"><span className="flex size-6 items-center justify-center rounded-full bg-violet-100 text-[9px] font-semibold text-violet-800">{Array.from(share.person.name)[0]?.toUpperCase()}</span><span className="truncate font-medium text-foreground">{share.direction === "inbound" ? share.person.name : `To ${share.person.name}`}</span><span>·</span><span className="shrink-0">{timeAgo(share.createdAt)}</span></div>
      <h3 className="line-clamp-2 text-sm font-semibold leading-5">{share.link.title}</h3><p className="mt-1 truncate text-[11px] text-muted-foreground">{site}</p>{share.link.description && <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{share.link.description}</p>}
      {share.message && <p className="mt-3 rounded-lg bg-muted/55 px-3 py-2 text-xs italic leading-relaxed text-muted-foreground">“{share.message}”</p>}
      {share.link.note && <p className="mt-2 text-[11px] text-muted-foreground"><span className="font-medium">Their note:</span> {share.link.note}</p>}
      <div className="mt-4 flex items-center gap-2">
        {share.status === "pending" && onAccept && onDecline ? <><Button type="button" size="sm" disabled={pending} className="flex-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700" onClick={onAccept}><Check data-icon="inline-start" />Add to my library</Button><Button type="button" size="sm" variant="outline" disabled={pending} aria-label="Decline share" onClick={onDecline} className="rounded-lg"><X /></Button></> : <><Badge variant="secondary" className="rounded-md">{share.direction === "outbound" && share.status === "accepted" ? "Accepted" : STATUS_LABEL[share.status]}</Badge>{onOpenItem ? <Button type="button" size="sm" variant="ghost" className="ml-auto rounded-lg" onClick={onOpenItem}>Open<ArrowUpRight data-icon="inline-end" /></Button> : <a href={share.link.url} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-300">Open original<ExternalLink className="size-3" /></a>}</>}
      </div>
    </CardContent>
  </Card>
}

export function SharedInboxView({ shares, onAccept, onDecline, onOpenUrl }: { shares: Share[]; onAccept: (share: Share) => Promise<void>; onDecline: (share: Share) => Promise<void>; onOpenUrl: (url: string) => void }) {
  const [pending, startTransition] = useTransition()
  const inbound = shares.filter((share) => share.direction === "inbound")
  const outbound = shares.filter((share) => share.direction === "outbound")
  const pendingCount = inbound.filter((share) => share.status === "pending").length
  return <div className="mx-auto w-full max-w-[1440px] px-5 pb-10 pt-8 sm:px-8 lg:px-10">
    <SectionHeading eyebrow="A LITTLE KNOWLEDGE GOES A LONG WAY" title="Shared with you" description="Good finds from your people, all in one place." trailing={<span className="flex items-center gap-2 text-xs text-muted-foreground"><span className="flex size-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Users className="size-4" /></span>{pendingCount} waiting for you</span>} />
    <Tabs defaultValue="received" className="w-full"><TabsList className="mb-6 h-10 w-full justify-start gap-1 rounded-xl bg-muted/60 p-1 sm:w-auto"><TabsTrigger value="received" className="rounded-lg px-4">Received <span className="ml-1 rounded-full bg-background/70 px-1.5 py-0.5 text-[10px]">{pendingCount}</span></TabsTrigger><TabsTrigger value="sent" className="rounded-lg px-4">Sent by you <span className="ml-1 rounded-full bg-background/70 px-1.5 py-0.5 text-[10px]">{outbound.length}</span></TabsTrigger></TabsList>
      <TabsContent value="received" className="mt-0"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{inbound.map((share) => <SharedCard key={share.id} share={share} pending={pending} onAccept={() => startTransition(() => onAccept(share))} onDecline={() => startTransition(() => onDecline(share))} onOpenItem={share.status === "accepted" ? () => onOpenUrl(share.link.url) : undefined} />)}</div>{inbound.length === 0 && <div className="rounded-2xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">No shared links yet. When a friend sends you one, it shows up here.</div>}</TabsContent>
      <TabsContent value="sent" className="mt-0"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{outbound.map((share) => <SharedCard key={share.id} share={share} />)}</div>{outbound.length === 0 && <div className="rounded-2xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">Links you share will appear here.</div>}</TabsContent>
    </Tabs>
  </div>
}
