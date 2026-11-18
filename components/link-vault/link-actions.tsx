"use client"

import { useEffect, useMemo, useState } from "react"
import { ArrowLeft, ArrowUpRight, Bell, CalendarDays, Check, CheckCircle2, ChevronRight, Copy, ExternalLink, FileText, Heart, Link2, Pencil, Plus, Share2, Star, Trash2, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { Citation, LinkType, Opportunity, SavedLink, SharedRequest } from "@/lib/mock-data"

const linkTypes: LinkType[] = ["Opportunity", "Article", "Book", "Paper", "Tool", "Other"]
const defaultCitation: Citation = { authors: "", publicationDate: "", publisher: "", doi: "" }

function guessDetails(urlValue: string) {
  try {
    const parsed = new URL(urlValue)
    const host = parsed.hostname.replace(/^www\./, "")
    const siteTitle = host.split(".")[0].replace(/[-_]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
    const samples: Record<string, { title: string; description: string }> = {
      "nsfgrfp.org": { title: "NSF Graduate Research Fellowship Program", description: "A graduate fellowship supporting outstanding research and future leaders in science, technology, engineering, and mathematics." },
      "nature.com": { title: "A new perspective on research and discovery", description: "A research feature exploring emerging ideas, evidence, and new directions in the field." },
      "goodreads.com": { title: "The Design of Everyday Things", description: "A thoughtful, practical read about creating products and experiences that make sense to the people who use them." },
      "fulbright.org": { title: "Fulbright U.S. Student Program", description: "An international program for recent graduates to study, teach, or conduct research abroad." },
      "zotero.org": { title: "Zotero — your personal research assistant", description: "Collect, organize, cite, and share your research from the browser." },
    }
    return { site: host, ...(samples[host] ?? { title: `${siteTitle} — saved for later`, description: `A useful resource from ${siteTitle}, saved to revisit and share.` }) }
  } catch {
    return null
  }
}

type AddLinkDialogProps = { open: boolean; onOpenChange: (open: boolean) => void; onSave: (link: Omit<SavedLink, "id" | "savedAt">) => void; onToast: (message: string) => void }

export function AddLinkDialog({ open, onOpenChange, onSave, onToast }: AddLinkDialogProps) {
  const [url, setUrl] = useState("")
  const [title, setTitle] = useState("")
  const [site, setSite] = useState("")
  const [description, setDescription] = useState("")
  const [type, setType] = useState<LinkType>("Article")
  const [tags, setTags] = useState("")
  const [note, setNote] = useState("")
  const [reminder, setReminder] = useState("")
  const [citation, setCitation] = useState<Citation>(defaultCitation)
  const [loading, setLoading] = useState(false)
  const [autoFilled, setAutoFilled] = useState(false)
  const [error, setError] = useState("")

  // Temporary: this effect drives the fake guessDetails() auto-fill and is removed in Milestone 3,
  // when the real metadata fetch replaces it.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return
    if (!url.trim()) { setLoading(false); setAutoFilled(false); return }
    let parsed: URL
    try { parsed = new URL(url.trim()) } catch { setLoading(false); return }
    if (!/^https?:$/.test(parsed.protocol)) return
    setLoading(true)
    const timer = window.setTimeout(() => {
      const guessed = guessDetails(url.trim())
      if (guessed) {
        setSite((current) => current || guessed.site)
        setTitle((current) => current || guessed.title)
        setDescription((current) => current || guessed.description)
        setAutoFilled(true)
      }
      setLoading(false)
    }, 650)
    return () => window.clearTimeout(timer)
  }, [url, open])
  /* eslint-enable react-hooks/set-state-in-effect */

  const reset = () => { setUrl(""); setTitle(""); setSite(""); setDescription(""); setType("Article"); setTags(""); setNote(""); setReminder(""); setCitation(defaultCitation); setLoading(false); setAutoFilled(false); setError("") }
  const close = (value: boolean) => { if (!value) reset(); onOpenChange(value) }
  const updateCitation = (key: keyof Citation, value: string) => setCitation((current) => ({ ...current, [key]: value }))
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    try {
      const parsed = new URL(url.trim())
      if (!/^https?:$/.test(parsed.protocol)) throw new Error("invalid")
    } catch { setError("Enter a complete link starting with https:// or http://."); return }
    if (!title.trim()) { setError("Add a title for this link."); return }
    const needsCitation = type === "Paper" || type === "Book" || type === "Article"
    onSave({ url: url.trim(), site: site.trim() || new URL(url.trim()).hostname.replace(/^www\./, ""), title: title.trim(), description: description.trim(), type, tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean), note: note.trim(), favorite: false, reminder: reminder || undefined, image: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=82", citation: needsCitation && Object.values(citation).some(Boolean) ? citation : undefined })
    reset()
    onOpenChange(false)
    onToast("Link added to your library")
  }

  return <Dialog open={open} onOpenChange={close}><DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[620px]"><form onSubmit={submit} className="flex flex-col gap-4"><DialogHeader><div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Plus className="size-5" /></div><DialogTitle className="text-lg">Save a new link</DialogTitle><DialogDescription>Keep the good stuff close. We&apos;ll fill in a few details as you go.</DialogDescription></DialogHeader>
    <label className="flex flex-col gap-2 text-xs font-medium">Link URL<div className="relative"><Input autoFocus value={url} onChange={(event) => { setUrl(event.target.value); setError("") }} placeholder="https://example.com/article" className="pr-10" />{loading ? <span aria-label="Loading link details" className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" /> : <Link2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />}</div>{autoFilled && !loading && <span className="flex items-center gap-1 text-[11px] font-normal text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="size-3.5" />Details filled in — feel free to edit them.</span>}</label>
    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_150px]"><label className="flex flex-col gap-2 text-xs font-medium">Title<Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Give this link a name" /></label><label className="flex flex-col gap-2 text-xs font-medium">Type<Select value={type} onValueChange={(value) => { if (value) setType(value as LinkType) }}><SelectTrigger className="w-full"><SelectValue placeholder="Choose type" /></SelectTrigger><SelectContent><SelectGroup>{linkTypes.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectGroup></SelectContent></Select></label></div>
    <label className="flex flex-col gap-2 text-xs font-medium">Website<Input value={site} onChange={(event) => setSite(event.target.value)} placeholder="example.com" /></label>
    <label className="flex flex-col gap-2 text-xs font-medium">Description<Textarea value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What is this link about?" rows={2} className="resize-y" /></label>
    <label className="flex flex-col gap-2 text-xs font-medium">Tags <span className="text-[10px] font-normal text-muted-foreground">Separate with commas</span><Input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="research, reading list" /></label>
    <label className="flex flex-col gap-2 text-xs font-medium">Private note <span className="text-[10px] font-normal text-muted-foreground">Only you can see this</span><Textarea value={note} onChange={(event) => setNote(event.target.value)} rows={2} placeholder="A thought to remember for later..." className="resize-y" /></label>
    <label className="flex flex-col gap-2 text-xs font-medium">Reminder <span className="text-[10px] font-normal text-muted-foreground">Optional</span><Input type="datetime-local" value={reminder} onChange={(event) => setReminder(event.target.value)} /></label>
    {(type === "Paper" || type === "Book" || type === "Article") && <div className="rounded-xl border border-border/75 bg-muted/30 p-3.5"><div className="mb-3 flex items-center gap-2 text-xs font-semibold"><FileText className="size-3.5 text-indigo-600" />Citation details <span className="font-normal text-muted-foreground">Optional</span></div><div className="grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1.5 text-[11px] font-medium">Author(s)<Input value={citation.authors} onChange={(event) => updateCitation("authors", event.target.value)} placeholder="Last name, initials" className="h-8 text-xs" /></label><label className="flex flex-col gap-1.5 text-[11px] font-medium">Year<Input value={citation.publicationDate} onChange={(event) => updateCitation("publicationDate", event.target.value)} placeholder="2026" className="h-8 text-xs" /></label><label className="flex flex-col gap-1.5 text-[11px] font-medium">Publisher / journal<Input value={citation.publisher} onChange={(event) => updateCitation("publisher", event.target.value)} placeholder="Publisher name" className="h-8 text-xs" /></label><label className="flex flex-col gap-1.5 text-[11px] font-medium">DOI<Input value={citation.doi} onChange={(event) => updateCitation("doi", event.target.value)} placeholder="10.0000/example" className="h-8 text-xs" /></label></div></div>}
    {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}<DialogFooter className="mt-1"><Button type="button" variant="outline" onClick={() => close(false)}>Cancel</Button><Button type="submit" className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Save link</Button></DialogFooter>
  </form></DialogContent></Dialog>
}

const people = [
  { name: "Maya Patel", email: "maya.patel@example.edu", initials: "MP", color: "bg-amber-100 text-amber-800" },
  { name: "Theo Martin", email: "theo.martin@example.edu", initials: "TM", color: "bg-sky-100 text-sky-800" },
  { name: "Priya Shah", email: "priya.shah@example.edu", initials: "PS", color: "bg-rose-100 text-rose-800" },
  { name: "Sam Rivera", email: "sam.rivera@example.edu", initials: "SR", color: "bg-emerald-100 text-emerald-800" },
]

export function ShareLinkDialog({ open, onOpenChange, item, onShare, onToast }: { open: boolean; onOpenChange: (open: boolean) => void; item?: SavedLink; onShare: (request: SharedRequest) => void; onToast: (message: string) => void }) {
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<(typeof people)[number]>()
  const [message, setMessage] = useState("")
  const [shared, setShared] = useState(false)
  const [copied, setCopied] = useState(false)
  const matchingPeople = useMemo(() => people.filter((person) => `${person.name} ${person.email}`.toLowerCase().includes(query.toLowerCase())), [query])
  const close = (value: boolean) => { if (!value) { setQuery(""); setSelected(undefined); setMessage(""); setShared(false); setCopied(false) } onOpenChange(value) }
  const copyLink = async () => {
    const url = item?.url ?? "https://linkvault.app/invite/jordan-w6p2"
    try { await navigator.clipboard.writeText(url) } catch { /* Clipboard may be unavailable in an embedded preview. */ }
    setCopied(true)
    onToast("Link copied to clipboard")
  }
  const send = () => {
    if (!item || !selected) return
    onShare({ id: `share-${Date.now()}`, title: item.title, site: item.site, description: item.description, image: item.image, sender: "You", initials: "JL", color: "bg-violet-100 text-violet-800", message: message.trim() || `Thought you might like this ${item.type.toLowerCase()}!`, sentAt: "Just now", status: "Pending", direction: "outbound" })
    setShared(true)
    onToast(`Shared with ${selected.name}`)
  }
  return <Dialog open={open} onOpenChange={close}><DialogContent className="sm:max-w-[480px]"><DialogHeader><div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Share2 className="size-5" /></div><DialogTitle>{shared ? "Your link is on its way" : "Share a good find"}</DialogTitle><DialogDescription>{shared ? "It will show up in your sent links." : "Send this link to someone who might find it useful."}</DialogDescription></DialogHeader>
    {item && <div className="flex items-center gap-3 rounded-xl border border-border/75 bg-muted/30 p-3"><img src={item.image} alt="" className="size-12 rounded-lg object-cover" /><div className="min-w-0"><p className="truncate text-sm font-semibold">{item.title}</p><p className="mt-1 truncate text-xs text-muted-foreground">{item.site}</p></div></div>}
    {shared ? <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"><CheckCircle2 className="mb-2 size-5" />Shared with {selected?.name}. You can find it in the Sent by you tab.</div> : <>
      <label className="flex flex-col gap-2 text-xs font-medium">Find someone<input value={query} onChange={(event) => { setQuery(event.target.value); setSelected(undefined) }} placeholder="Search by name or email" className="h-9 rounded-lg border border-input bg-background px-3 text-sm font-normal outline-none focus:border-indigo-400" /></label>
      {query && <div className="-mt-2 flex flex-col gap-1">{matchingPeople.map((person) => <button key={person.email} type="button" onClick={() => setSelected(person)} className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-left transition ${selected?.email === person.email ? "bg-indigo-50 ring-1 ring-indigo-200 dark:bg-indigo-950/50 dark:ring-indigo-900" : "hover:bg-muted"}`}><span className={`flex size-8 items-center justify-center rounded-full text-[10px] font-semibold ${person.color}`}>{person.initials}</span><span className="min-w-0 flex-1"><span className="block text-xs font-medium">{person.name}</span><span className="block truncate text-[11px] text-muted-foreground">{person.email}</span></span>{selected?.email === person.email && <Check className="size-4 text-indigo-600" />}</button>)}{matchingPeople.length === 0 && <button type="button" onClick={() => setSelected({ name: query, email: query, initials: query.slice(0, 2).toUpperCase(), color: "bg-indigo-100 text-indigo-800" })} className="rounded-lg px-3 py-2 text-left text-xs text-indigo-700 hover:bg-indigo-50">Invite “{query}” by email</button>}</div>}
      <label className="flex flex-col gap-2 text-xs font-medium">Add a note <span className="text-[10px] font-normal text-muted-foreground">Optional</span><Textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={2} placeholder="Thought you might like this..." className="resize-none" /></label>
    </>}
    <DialogFooter className="mt-1 sm:justify-between">{!shared && <Button type="button" variant="outline" onClick={copyLink} className="rounded-lg"><Copy data-icon="inline-start" />{copied ? "Copied" : "Copy link instead"}</Button>}<div className="flex gap-2">{shared ? <Button type="button" onClick={() => close(false)} className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Done</Button> : <><Button type="button" variant="outline" onClick={() => close(false)}>Cancel</Button><Button type="button" disabled={!selected} onClick={send} className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Send link<ArrowUpRight data-icon="inline-end" /></Button></>}</div></DialogFooter>
  </DialogContent></Dialog>
}

function citationText(item: SavedLink) {
  if (!item.citation) return `${item.title}. (${new Date(`${item.savedAt}T12:00:00`).getFullYear()}). ${item.site}. ${item.url}`
  const { authors, publicationDate, publisher, doi } = item.citation
  const year = publicationDate ? ` (${publicationDate}).` : "."
  const source = publisher ? ` ${publisher}.` : ""
  const link = doi ? ` https://doi.org/${doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, "")}` : ` ${item.url}`
  return `${authors || item.site}${year} ${item.title}.${source}${link}`
}

export function LinkDetailView({ item, opportunity, onBack, onUpdate, onToggleFavorite, onShare, onAddOpportunity, onOpenOpportunity, onDelete, onToast }: { item: SavedLink; opportunity?: Opportunity; onBack: () => void; onUpdate: (patch: Partial<SavedLink>) => void; onToggleFavorite: () => void; onShare: () => void; onAddOpportunity: () => void; onOpenOpportunity: () => void; onDelete: () => void; onToast: (message: string) => void }) {
  const [tagDraft, setTagDraft] = useState("")
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [citationCopied, setCitationCopied] = useState(false)
  const addTag = (event: React.FormEvent) => { event.preventDefault(); const tag = tagDraft.trim(); if (!tag || item.tags.includes(tag)) return; onUpdate({ tags: [...item.tags, tag] }); setTagDraft("") }
  const removeTag = (tag: string) => onUpdate({ tags: item.tags.filter((entry) => entry !== tag) })
  const copyCitation = async () => { try { await navigator.clipboard.writeText(citationText(item)) } catch { /* Clipboard may be unavailable in an embedded preview. */ } setCitationCopied(true); onToast("Citation copied") }
  return <div className="mx-auto w-full max-w-[1180px] px-5 pb-12 pt-7 sm:px-8 lg:px-10">
    <button type="button" onClick={onBack} className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-4" />Back to your library</button>
    <div className="grid gap-7 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.85fr)]">
      <div className="min-w-0">
        <div className="relative mb-5 h-56 overflow-hidden rounded-2xl bg-muted sm:h-[330px]"><img src={item.image} alt="" className="size-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/5 to-transparent" /><div className="absolute bottom-4 left-4 flex items-center gap-2 sm:bottom-6 sm:left-6"><Badge className="border border-white/40 bg-white/90 text-slate-700 hover:bg-white/90">{item.type}</Badge>{item.reminder && <Badge variant="outline" className="border-white/60 bg-white/15 text-white backdrop-blur"><Bell data-icon="inline-start" />Reminder set</Badge>}</div><Button type="button" variant="ghost" size="icon" onClick={onToggleFavorite} aria-label={item.favorite ? "Remove from favorites" : "Add to favorites"} aria-pressed={item.favorite} className="absolute right-4 top-4 rounded-full bg-white/90 text-amber-500 shadow-sm hover:bg-white"><Star className={`size-4 ${item.favorite ? "fill-current" : ""}`} /></Button></div>
        <div className="mb-6 flex items-center gap-2 text-xs text-muted-foreground"><img src={`https://www.google.com/s2/favicons?domain=${item.site}&sz=32`} alt="" className="size-4 rounded-sm" /><span>{item.site}</span><span>·</span><span>Saved {new Date(`${item.savedAt.slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}</span></div>
        <h1 className="max-w-3xl text-2xl font-semibold leading-tight tracking-[-0.04em] sm:text-[34px]">{item.title}</h1><p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">{item.description || "Add a little context to remember what made this one worth saving."}</p>
        <div className="mt-5 flex flex-wrap gap-2"><a href={item.url} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white transition hover:bg-indigo-700">Open original<ExternalLink className="size-3.5" /></a><Button type="button" variant="outline" onClick={onShare} className="h-9 rounded-lg"><Share2 data-icon="inline-start" />Share link</Button><Button type="button" variant="outline" onClick={onToggleFavorite} className="h-9 rounded-lg"><Heart data-icon="inline-start" className={item.favorite ? "fill-rose-500 text-rose-500" : ""} />{item.favorite ? "Favorited" : "Favorite"}</Button></div>

        <Card className="mt-7 border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="pb-3"><div className="flex items-center justify-between gap-4"><div><CardTitle className="text-base">Your note</CardTitle><p className="mt-1 text-xs text-muted-foreground">A private thought to keep with this link.</p></div><Pencil className="size-4 text-muted-foreground" /></div></CardHeader><CardContent><Textarea value={item.note} onChange={(event) => onUpdate({ note: event.target.value })} rows={4} placeholder="Why did you save this? What should you remember?" className="resize-y border-0 bg-muted/45 focus-visible:ring-1 focus-visible:ring-indigo-500/35" /><p className="mt-2 text-[10px] text-muted-foreground">Saved automatically in this session</p></CardContent></Card>

        {(item.type === "Article" || item.type === "Book" || item.type === "Paper") && <Card className="mt-4 border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="flex-row items-center justify-between gap-3 pb-3"><div><CardTitle className="text-base">Citation</CardTitle><p className="mt-1 text-xs text-muted-foreground">Formatted in a simple APA-style reference.</p></div><Button type="button" variant="outline" size="sm" onClick={copyCitation} className="rounded-lg"><Copy data-icon="inline-start" />{citationCopied ? "Copied" : "Copy"}</Button></CardHeader><CardContent><div className="rounded-lg bg-muted/45 p-3.5 text-sm leading-relaxed text-muted-foreground">{citationText(item)}</div><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1.5 text-[11px] font-medium">Author(s)<Input value={item.citation?.authors ?? ""} onChange={(event) => onUpdate({ citation: { ...(item.citation ?? defaultCitation), authors: event.target.value } })} placeholder="Author name" className="h-8 text-xs" /></label><label className="flex flex-col gap-1.5 text-[11px] font-medium">Publication year<Input value={item.citation?.publicationDate ?? ""} onChange={(event) => onUpdate({ citation: { ...(item.citation ?? defaultCitation), publicationDate: event.target.value } })} placeholder="2026" className="h-8 text-xs" /></label><label className="flex flex-col gap-1.5 text-[11px] font-medium">Publisher or journal<Input value={item.citation?.publisher ?? ""} onChange={(event) => onUpdate({ citation: { ...(item.citation ?? defaultCitation), publisher: event.target.value } })} placeholder="Publisher name" className="h-8 text-xs" /></label><label className="flex flex-col gap-1.5 text-[11px] font-medium">DOI<Input value={item.citation?.doi ?? ""} onChange={(event) => onUpdate({ citation: { ...(item.citation ?? defaultCitation), doi: event.target.value } })} placeholder="10.0000/example" className="h-8 text-xs" /></label></div></CardContent></Card>}
      </div>

      <aside className="flex flex-col gap-4">
        <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="pb-2"><CardTitle className="text-sm">Tags</CardTitle></CardHeader><CardContent><div className="flex flex-wrap gap-2">{item.tags.map((tag) => <Badge key={tag} variant="secondary" className="gap-1 rounded-md bg-muted/75 px-2 py-1 text-xs">{tag}<button type="button" onClick={() => removeTag(tag)} aria-label={`Remove tag ${tag}`} className="ml-0.5 rounded-full text-muted-foreground hover:text-foreground"><X className="size-3" /></button></Badge>)}</div><form onSubmit={addTag} className="mt-3 flex gap-2"><Input value={tagDraft} onChange={(event) => setTagDraft(event.target.value)} placeholder="Add a tag" aria-label="New tag" className="h-8 text-xs" /><Button type="submit" variant="outline" size="icon-sm" aria-label="Add tag" className="size-8"><Plus /></Button></form></CardContent></Card>
        <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="pb-2"><CardTitle className="text-sm">Reminder</CardTitle></CardHeader><CardContent><label className="flex items-center gap-2 text-xs text-muted-foreground"><CalendarDays className="size-4" />Remind me on</label><Input type="datetime-local" value={item.reminder ?? ""} onChange={(event) => onUpdate({ reminder: event.target.value || undefined })} className="mt-2 h-9 text-xs" />{item.reminder && <button type="button" onClick={() => onUpdate({ reminder: undefined })} className="mt-2 text-[11px] font-medium text-muted-foreground hover:text-foreground">Remove reminder</button>}</CardContent></Card>
        {item.type === "Opportunity" && <Card className="border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-white shadow-none dark:border-indigo-950 dark:from-indigo-950/35 dark:to-card"><CardHeader className="pb-2"><CardTitle className="text-sm">Opportunity tracker</CardTitle><p className="text-xs text-muted-foreground">Keep an eye on application details and next steps.</p></CardHeader><CardContent>{opportunity ? <><Badge variant="outline" className="mb-3 rounded-md border-indigo-100 bg-white text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-200">{opportunity.status}</Badge><Button type="button" onClick={onOpenOpportunity} className="w-full rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">View application<ChevronRight data-icon="inline-end" /></Button></> : <Button type="button" onClick={onAddOpportunity} className="w-full rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"><Plus data-icon="inline-start" />Track this opportunity</Button>}</CardContent></Card>}
        <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="pb-2"><CardTitle className="text-sm">Link details</CardTitle></CardHeader><CardContent className="flex flex-col gap-3"><div className="flex justify-between gap-3 text-xs"><span className="text-muted-foreground">Type</span><span className="font-medium">{item.type}</span></div><div className="flex justify-between gap-3 text-xs"><span className="text-muted-foreground">Saved</span><span className="font-medium">{new Date(`${item.savedAt.slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span></div><a href={item.url} target="_blank" rel="noreferrer" className="mt-1 flex items-center gap-2 truncate border-t border-border/70 pt-3 text-xs text-indigo-600 hover:underline dark:text-indigo-300"><Link2 className="size-3.5 shrink-0" /><span className="truncate">{item.url}</span></a></CardContent></Card>
        <Button type="button" variant="ghost" onClick={() => setDeleteOpen(true)} className="justify-start rounded-lg text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/25"><Trash2 data-icon="inline-start" />Delete saved link</Button>
      </aside>
    </div>
    <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}><DialogContent className="sm:max-w-[420px]"><DialogHeader><DialogTitle>Delete this saved link?</DialogTitle><DialogDescription>This removes “{item.title}” from your current library session. This cannot be undone.</DialogDescription></DialogHeader><DialogFooter><Button type="button" variant="outline" onClick={() => setDeleteOpen(false)}>Keep link</Button><Button type="button" variant="destructive" onClick={() => { setDeleteOpen(false); onDelete() }}>Delete link</Button></DialogFooter></DialogContent></Dialog>
  </div>
}
