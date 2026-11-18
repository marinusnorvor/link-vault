"use client"

import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react"
import { ArrowLeft, ArrowUpRight, Bell, CalendarDays, Check, CheckCircle2, ChevronRight, Copy, ExternalLink, FileText, Heart, Link2, Pencil, Plus, Share2, Star, Trash2, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { ItemImage, SiteIcon } from "@/components/link-vault/item-image"
import { siteLabel } from "@/components/link-vault/library-view"
import { createItem, setReminder, updateItem, type ItemResult } from "@/app/items/actions"
import { formatApa } from "@/lib/citation/apa"
import { publishedOnForInput, splitAuthors, splitTags, type ItemInput } from "@/lib/items/schema"
import type { PageMetadata } from "@/lib/metadata/extract"
import { parseHttpUrl } from "@/lib/url/normalize"
import { utcToZoned } from "@/lib/zoned-time"
import type { SharedRequest } from "@/lib/mock-data"
import { APPLICATION_STATUS_LABELS, ITEM_TYPES, ITEM_TYPE_LABELS, hasCitation, type Application, type Item, type ItemType } from "@/lib/types"

// The whole item as form input, so every save sends a complete, validated item.
export function itemToInput(item: Item): ItemInput {
  return {
    url: item.url,
    title: item.title,
    description: item.description,
    imageUrl: item.imageUrl,
    siteName: item.siteName,
    type: item.type,
    organization: item.organization,
    note: item.note,
    favorite: item.favorite,
    tags: item.tags,
    authors: item.authors,
    publishedOn: item.publishedOn,
    publisher: item.publisher,
    doi: item.doi,
  }
}

// A reminder as the form shows it: date and time on the user's wall clock (empty = none).
export type ReminderDraft = { date: string; time: string }

export function reminderDraft(item: Item | undefined, timeZone: string): ReminderDraft {
  return item?.reminder ? utcToZoned(item.reminder.remindAt, timeZone) : { date: "", time: "" }
}

export function formatReminder(remindAt: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, dateStyle: "medium", timeStyle: "short" }).format(new Date(remindAt))
}

// Date and time inputs for a reminder, in the user's timezone.
export function ReminderInputs({ value, onChange, compact = false }: { value: ReminderDraft; onChange: (value: ReminderDraft) => void; compact?: boolean }) {
  const size = compact ? "h-8 text-[11px]" : "h-9 text-xs"
  const id = useId()
  return <div className="grid grid-cols-2 gap-2"><label className="sr-only" htmlFor={`${id}-date`}>Reminder date</label><Input id={`${id}-date`} type="date" value={value.date} onChange={(event) => onChange({ date: event.target.value, time: value.time || "09:00" })} className={size} /><label className="sr-only" htmlFor={`${id}-time`}>Reminder time</label><Input id={`${id}-time`} type="time" value={value.time} onChange={(event) => onChange({ ...value, time: event.target.value })} className={size} /></div>
}

type FormState = {
  url: string
  title: string
  type: ItemType
  siteName: string
  organization: string
  imageUrl: string
  description: string
  tags: string
  note: string
  favorite: boolean
  authors: string
  publishedOn: string
  publisher: string
  doi: string
}

function formFromItem(item?: Item): FormState {
  return {
    url: item?.url ?? "",
    title: item?.title ?? "",
    type: item?.type ?? "article",
    siteName: item?.siteName ?? "",
    organization: item?.organization ?? "",
    imageUrl: item?.imageUrl ?? "",
    description: item?.description ?? "",
    tags: item?.tags.join(", ") ?? "",
    note: item?.note ?? "",
    favorite: item?.favorite ?? false,
    authors: item?.authors.join("; ") ?? "",
    publishedOn: publishedOnForInput(item?.publishedOn ?? null),
    publisher: item?.publisher ?? "",
    doi: item?.doi ?? "",
  }
}

function inputFromForm(form: FormState): ItemInput {
  const citation = hasCitation(form.type)
  return {
    url: form.url,
    title: form.title,
    description: form.description,
    imageUrl: form.imageUrl,
    siteName: form.siteName,
    type: form.type,
    organization: form.organization,
    note: form.note,
    favorite: form.favorite,
    tags: splitTags(form.tags),
    authors: citation ? splitAuthors(form.authors) : [],
    publishedOn: citation ? form.publishedOn : null,
    publisher: citation ? form.publisher : null,
    doi: citation ? form.doi : null,
  }
}

type ItemFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  item?: Item
  timeZone: string
  onSaved: (item: Item, created: boolean) => void
  onOpenExisting: (id: string) => void
}

// Add a new link, or edit an existing one (when `item` is given). The parent remounts it
// (with a key) each time it opens, so the form always starts from the current values.
export function ItemFormDialog({ open, onOpenChange, item, timeZone, onSaved, onOpenExisting }: ItemFormDialogProps) {
  const [form, setForm] = useState<FormState>(() => formFromItem(item))
  const initialReminder = useMemo(() => reminderDraft(item, timeZone), [item, timeZone])
  const [reminder, setReminderDraft] = useState<ReminderDraft>(initialReminder)
  const [error, setError] = useState("")
  const [duplicate, setDuplicate] = useState<{ id: string; title: string }>()
  const [pending, startTransition] = useTransition()
  const [lookup, setLookup] = useState<"idle" | "loading" | "filled" | "failed">("idle")
  const editing = Boolean(item)
  // Fields the user typed in are never overwritten by auto-fill.
  const touched = useRef(new Set<keyof FormState>())
  const lookupTimer = useRef<number | undefined>(undefined)
  const lookupAbort = useRef<AbortController | null>(null)
  useEffect(() => () => { window.clearTimeout(lookupTimer.current); lookupAbort.current?.abort() }, [])
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => { touched.current.add(key); setForm((current) => ({ ...current, [key]: value })); setError(""); setDuplicate(undefined) }

  // Reads the page's details (title, description, image, citation) and fills empty fields.
  const fillFrom = (metadata: PageMetadata) => setForm((current) => {
    const next = { ...current }
    const fill = (key: keyof FormState, value: string | null | undefined) => {
      if (value && !touched.current.has(key) && !String(next[key]).trim()) (next[key] as string) = value
    }
    fill("title", metadata.title)
    fill("description", metadata.description)
    fill("imageUrl", metadata.imageUrl)
    fill("siteName", metadata.siteName)
    fill("authors", metadata.authors.join("; "))
    fill("publishedOn", metadata.publishedOn)
    fill("publisher", metadata.publisher)
    fill("doi", metadata.doi)
    if (metadata.type && !touched.current.has("type")) next.type = metadata.type
    return next
  })
  const scheduleLookup = (value: string) => {
    window.clearTimeout(lookupTimer.current)
    lookupAbort.current?.abort()
    if (editing || !parseHttpUrl(value)) { setLookup("idle"); return }
    lookupTimer.current = window.setTimeout(async () => {
      const controller = new AbortController()
      lookupAbort.current = controller
      setLookup("loading")
      try {
        const response = await fetch("/api/metadata", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: value.trim() }), signal: controller.signal })
        const body = (await response.json()) as { ok: boolean; metadata?: PageMetadata }
        if (body.ok && body.metadata) { fillFrom(body.metadata); setLookup("filled") } else setLookup("failed")
      } catch {
        if (!controller.signal.aborted) setLookup("failed")
      }
    }, 500)
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    startTransition(async () => {
      const input = inputFromForm(form)
      const result: ItemResult = item ? await updateItem(item.id, input) : await createItem(input)
      if (result.ok) {
        // The reminder is saved after the link; the link stays saved even if the reminder fails.
        let saved = result.item
        const reminderChanged = reminder.date !== initialReminder.date || reminder.time !== initialReminder.time
        if (reminderChanged) {
          const reminderResult = await setReminder(saved.id, reminder.date ? reminder : null)
          if (reminderResult.ok) saved = reminderResult.item
          else {
            onSaved(saved, !item)
            setError(`Link saved, but the reminder was not: ${reminderResult.error}`)
            return
          }
        }
        onSaved(saved, !item)
        onOpenChange(false)
        return
      }
      setError(result.error)
      setDuplicate(result.duplicate && result.duplicate.id !== item?.id ? result.duplicate : undefined)
    })
  }

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[620px]"><form onSubmit={submit} className="flex flex-col gap-4"><DialogHeader><div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">{editing ? <Pencil className="size-5" /> : <Plus className="size-5" />}</div><DialogTitle className="text-lg">{editing ? "Edit saved link" : "Save a new link"}</DialogTitle><DialogDescription>{editing ? "Change any detail. Everything stays editable." : "Keep the good stuff close. Fill in what you know; everything stays editable."}</DialogDescription></DialogHeader>
    <label className="flex flex-col gap-2 text-xs font-medium">Link URL<div className="relative"><Input autoFocus={!editing} value={form.url} onChange={(event) => { set("url", event.target.value); scheduleLookup(event.target.value) }} placeholder="https://example.com/article" inputMode="url" className="pr-10" />{lookup === "loading" ? <span aria-label="Reading link details" className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" /> : <Link2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />}</div>{lookup === "filled" && <span role="status" className="flex items-center gap-1 text-[11px] font-normal text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="size-3.5" />Auto-filled from page. Every field stays editable.</span>}{lookup === "failed" && <span role="status" className="text-[11px] font-normal text-muted-foreground">Couldn&apos;t read details from that page. Fill in what you know.</span>}</label>
    <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_150px]"><label className="flex flex-col gap-2 text-xs font-medium">Title<Input value={form.title} onChange={(event) => set("title", event.target.value)} placeholder="Give this link a name" /></label><label className="flex flex-col gap-2 text-xs font-medium">Type<Select value={form.type} onValueChange={(value) => { if (value) set("type", value as ItemType) }}><SelectTrigger className="w-full"><SelectValue placeholder="Choose type">{ITEM_TYPE_LABELS[form.type]}</SelectValue></SelectTrigger><SelectContent><SelectGroup>{ITEM_TYPES.map((type) => <SelectItem key={type} value={type}>{ITEM_TYPE_LABELS[type]}</SelectItem>)}</SelectGroup></SelectContent></Select></label></div>
    <div className="grid gap-4 sm:grid-cols-2"><label className="flex flex-col gap-2 text-xs font-medium">Website<Input value={form.siteName} onChange={(event) => set("siteName", event.target.value)} placeholder="example.com" /></label><label className="flex flex-col gap-2 text-xs font-medium">Organization <span className="text-[10px] font-normal text-muted-foreground">Optional</span><Input value={form.organization} onChange={(event) => set("organization", event.target.value)} placeholder="Who offers or publishes it" /></label></div>
    <label className="flex flex-col gap-2 text-xs font-medium">Preview image URL <span className="text-[10px] font-normal text-muted-foreground">Optional</span><Input value={form.imageUrl} onChange={(event) => set("imageUrl", event.target.value)} placeholder="https://example.com/image.jpg" inputMode="url" /></label>
    <label className="flex flex-col gap-2 text-xs font-medium">Description<Textarea value={form.description} onChange={(event) => set("description", event.target.value)} placeholder="What is this link about?" rows={2} className="resize-y" /></label>
    <label className="flex flex-col gap-2 text-xs font-medium">Tags <span className="text-[10px] font-normal text-muted-foreground">Separate with commas</span><Input value={form.tags} onChange={(event) => set("tags", event.target.value)} placeholder="research, reading list" /></label>
    <label className="flex flex-col gap-2 text-xs font-medium">Private note <span className="text-[10px] font-normal text-muted-foreground">Only you can see this</span><Textarea value={form.note} onChange={(event) => set("note", event.target.value)} rows={2} placeholder="A thought to remember for later..." className="resize-y" /></label>
    <div className="flex flex-col gap-2 text-xs font-medium"><span className="flex items-center gap-1.5"><Bell className="size-3.5 text-muted-foreground" />Review reminder <span className="text-[10px] font-normal text-muted-foreground">Optional. Emailed at this time ({timeZone.replaceAll("_", " ")})</span></span><ReminderInputs value={reminder} onChange={setReminderDraft} />{reminder.date && <button type="button" onClick={() => setReminderDraft({ date: "", time: "" })} className="self-start text-[11px] font-medium text-muted-foreground hover:text-foreground">Clear reminder</button>}</div>
    <label className="flex items-center justify-between gap-3 text-xs font-medium">Mark as favorite<Switch checked={form.favorite} onCheckedChange={(value) => set("favorite", value)} aria-label="Mark as favorite" /></label>
    {hasCitation(form.type) && <div className="rounded-xl border border-border/75 bg-muted/30 p-3.5"><div className="mb-3 flex items-center gap-2 text-xs font-semibold"><FileText className="size-3.5 text-indigo-600" />Citation details <span className="font-normal text-muted-foreground">Optional</span></div><div className="grid gap-3 sm:grid-cols-2"><label className="flex flex-col gap-1.5 text-[11px] font-medium">Author(s) <span className="font-normal text-muted-foreground">Separate people with ;</span><Input value={form.authors} onChange={(event) => set("authors", event.target.value)} placeholder="Smith, J.; Doe, A." className="h-8 text-xs" /></label><label className="flex flex-col gap-1.5 text-[11px] font-medium">Publication date <span className="font-normal text-muted-foreground">Year, or YYYY-MM-DD</span><Input value={form.publishedOn} onChange={(event) => set("publishedOn", event.target.value)} placeholder="2026" className="h-8 text-xs" /></label><label className="flex flex-col gap-1.5 text-[11px] font-medium">Publisher / journal<Input value={form.publisher} onChange={(event) => set("publisher", event.target.value)} placeholder="Publisher name" className="h-8 text-xs" /></label><label className="flex flex-col gap-1.5 text-[11px] font-medium">DOI<Input value={form.doi} onChange={(event) => set("doi", event.target.value)} placeholder="10.0000/example" className="h-8 text-xs" /></label></div></div>}
    {error && <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-rose-600">{error}{duplicate && <button type="button" onClick={() => { onOpenChange(false); onOpenExisting(duplicate.id) }} className="font-medium text-indigo-600 underline-offset-2 hover:underline dark:text-indigo-300">Open “{duplicate.title}”</button>}</div>}
    <DialogFooter className="mt-1"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={pending} className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">{pending ? "Saving…" : editing ? "Save changes" : "Save link"}</Button></DialogFooter>
  </form></DialogContent></Dialog>
}

// Placeholder contacts until sharing is built in Milestone 7.
const people = [
  { name: "Maya Patel", email: "maya.patel@example.edu", initials: "MP", color: "bg-amber-100 text-amber-800" },
  { name: "Theo Martin", email: "theo.martin@example.edu", initials: "TM", color: "bg-sky-100 text-sky-800" },
  { name: "Priya Shah", email: "priya.shah@example.edu", initials: "PS", color: "bg-rose-100 text-rose-800" },
  { name: "Sam Rivera", email: "sam.rivera@example.edu", initials: "SR", color: "bg-emerald-100 text-emerald-800" },
]

export function ShareLinkDialog({ open, onOpenChange, item, onShare, onToast }: { open: boolean; onOpenChange: (open: boolean) => void; item?: Item; onShare: (request: SharedRequest) => void; onToast: (message: string) => void }) {
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<(typeof people)[number]>()
  const [message, setMessage] = useState("")
  const [shared, setShared] = useState(false)
  const [copied, setCopied] = useState(false)
  const matchingPeople = useMemo(() => people.filter((person) => `${person.name} ${person.email}`.toLowerCase().includes(query.toLowerCase())), [query])
  const close = (value: boolean) => { if (!value) { setQuery(""); setSelected(undefined); setMessage(""); setShared(false); setCopied(false) } onOpenChange(value) }
  const copyLink = async () => {
    if (!item) return
    try { await navigator.clipboard.writeText(item.url) } catch { /* Clipboard may be unavailable in an embedded preview. */ }
    setCopied(true)
    onToast("Link copied to clipboard")
  }
  const send = () => {
    if (!item || !selected) return
    onShare({ id: `share-${Date.now()}`, title: item.title, site: siteLabel(item), description: item.description ?? "", image: item.imageUrl ?? "", sender: "You", initials: "Y", color: "bg-violet-100 text-violet-800", message: message.trim() || `Thought you might like this ${ITEM_TYPE_LABELS[item.type].toLowerCase()}!`, sentAt: "Just now", status: "Pending", direction: "outbound" })
    setShared(true)
    onToast(`Shared with ${selected.name}`)
  }
  return <Dialog open={open} onOpenChange={close}><DialogContent className="sm:max-w-[480px]"><DialogHeader><div className="mb-1 flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Share2 className="size-5" /></div><DialogTitle>{shared ? "Your link is on its way" : "Share a good find"}</DialogTitle><DialogDescription>{shared ? "It will show up in your sent links." : "Send this link to someone who might find it useful."}</DialogDescription></DialogHeader>
    {item && <div className="flex items-center gap-3 rounded-xl border border-border/75 bg-muted/30 p-3"><span className="size-12 shrink-0 overflow-hidden rounded-lg"><ItemImage src={item.imageUrl} title={item.title} url={item.url} letterClassName="text-lg" /></span><div className="min-w-0"><p className="truncate text-sm font-semibold">{item.title}</p><p className="mt-1 truncate text-xs text-muted-foreground">{siteLabel(item)}</p></div></div>}
    {shared ? <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"><CheckCircle2 className="mb-2 size-5" />Shared with {selected?.name}. You can find it in the Sent by you tab.</div> : <>
      <label className="flex flex-col gap-2 text-xs font-medium">Find someone<input value={query} onChange={(event) => { setQuery(event.target.value); setSelected(undefined) }} placeholder="Search by name or email" className="h-9 rounded-lg border border-input bg-background px-3 text-sm font-normal outline-none focus:border-indigo-400" /></label>
      {query && <div className="-mt-2 flex flex-col gap-1">{matchingPeople.map((person) => <button key={person.email} type="button" onClick={() => setSelected(person)} className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-left transition ${selected?.email === person.email ? "bg-indigo-50 ring-1 ring-indigo-200 dark:bg-indigo-950/50 dark:ring-indigo-900" : "hover:bg-muted"}`}><span className={`flex size-8 items-center justify-center rounded-full text-[10px] font-semibold ${person.color}`}>{person.initials}</span><span className="min-w-0 flex-1"><span className="block text-xs font-medium">{person.name}</span><span className="block truncate text-[11px] text-muted-foreground">{person.email}</span></span>{selected?.email === person.email && <Check className="size-4 text-indigo-600" />}</button>)}{matchingPeople.length === 0 && <button type="button" onClick={() => setSelected({ name: query, email: query, initials: query.slice(0, 2).toUpperCase(), color: "bg-indigo-100 text-indigo-800" })} className="rounded-lg px-3 py-2 text-left text-xs text-indigo-700 hover:bg-indigo-50">Invite “{query}” by email</button>}</div>}
      <label className="flex flex-col gap-2 text-xs font-medium">Add a note <span className="text-[10px] font-normal text-muted-foreground">Optional</span><Textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={2} placeholder="Thought you might like this..." className="resize-none" /></label>
    </>}
    <DialogFooter className="mt-1 sm:justify-between">{!shared && <Button type="button" variant="outline" onClick={copyLink} className="rounded-lg"><Copy data-icon="inline-start" />{copied ? "Copied" : "Copy link instead"}</Button>}<div className="flex gap-2">{shared ? <Button type="button" onClick={() => close(false)} className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Done</Button> : <><Button type="button" variant="outline" onClick={() => close(false)}>Cancel</Button><Button type="button" disabled={!selected} onClick={send} className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Send link<ArrowUpRight data-icon="inline-end" /></Button></>}</div></DialogFooter>
  </DialogContent></Dialog>
}

function citationFor(item: Item) {
  return formatApa({ type: item.type, title: item.title, url: item.url, authors: item.authors, publishedOn: item.publishedOn, publisher: item.publisher, siteName: item.siteName, doi: item.doi })
}

function longDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
}

type CitationDraft = { authors: string; publishedOn: string; publisher: string; doi: string }

type LinkDetailViewProps = {
  item: Item
  application?: Application
  timeZone: string
  onBack: () => void
  onSave: (input: ItemInput) => Promise<boolean>
  onToggleFavorite: () => void
  onEdit: () => void
  onShare: () => void
  onStartApplication: () => void
  onOpenApplication: () => void
  onRestoreOpportunity: () => void
  onDelete: () => Promise<boolean>
  onSetReminder: (value: ReminderDraft | null) => Promise<boolean>
  onToast: (message: string) => void
}

export function LinkDetailView({ item, application, timeZone, onSetReminder, onBack, onSave, onToggleFavorite, onEdit, onShare, onStartApplication, onOpenApplication, onRestoreOpportunity, onDelete, onToast }: LinkDetailViewProps) {
  const [tagDraft, setTagDraft] = useState("")
  const [note, setNote] = useState(item.note ?? "")
  const [citation, setCitation] = useState<CitationDraft>({ authors: item.authors.join("; "), publishedOn: publishedOnForInput(item.publishedOn), publisher: item.publisher ?? "", doi: item.doi ?? "" })
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [citationCopied, setCitationCopied] = useState(false)
  const [noteStatus, setNoteStatus] = useState("")
  const [reminder, setReminderDraft] = useState<ReminderDraft>(() => reminderDraft(item, timeZone))
  const [pending, startTransition] = useTransition()
  const site = siteLabel(item)

  const save = (patch: Partial<ItemInput>, onDone?: (ok: boolean) => void) => startTransition(async () => { const ok = await onSave({ ...itemToInput(item), ...patch }); onDone?.(ok) })
  const saveNote = () => { if (note.trim() === (item.note ?? "")) return; setNoteStatus("Saving…"); save({ note }, (ok) => setNoteStatus(ok ? "Saved" : "Not saved")) }
  const saveCitation = () => {
    const current = { authors: item.authors.join("; "), publishedOn: publishedOnForInput(item.publishedOn), publisher: item.publisher ?? "", doi: item.doi ?? "" }
    if (JSON.stringify(current) === JSON.stringify(citation)) return
    save({ authors: splitAuthors(citation.authors), publishedOn: citation.publishedOn, publisher: citation.publisher, doi: citation.doi })
  }
  const addTag = (event: React.FormEvent) => { event.preventDefault(); const tag = tagDraft.trim(); if (!tag || item.tags.some((entry) => entry.toLowerCase() === tag.toLowerCase())) return; save({ tags: [...item.tags, tag] }, (ok) => { if (ok) setTagDraft("") }) }
  const removeTag = (tag: string) => save({ tags: item.tags.filter((entry) => entry !== tag) })
  const reference = citationFor(item)
  const copyCitation = async () => { try { await navigator.clipboard.writeText(reference.text) } catch { /* Clipboard may be unavailable in an embedded preview. */ } setCitationCopied(true); onToast("Citation copied") }
  const confirmDelete = () => startTransition(async () => { if (await onDelete()) setDeleteOpen(false) })
  const citationField = (key: keyof CitationDraft, label: string, placeholder: string) => <label className="flex flex-col gap-1.5 text-[11px] font-medium">{label}<Input value={citation[key]} onChange={(event) => setCitation((current) => ({ ...current, [key]: event.target.value }))} onBlur={saveCitation} placeholder={placeholder} className="h-8 text-xs" /></label>

  return <div className="mx-auto w-full max-w-[1180px] px-5 pb-12 pt-7 sm:px-8 lg:px-10">
    <button type="button" onClick={onBack} className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-4" />Back to your library</button>
    <div className="grid gap-7 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.85fr)]">
      <div className="min-w-0">
        <div className="relative mb-5 h-56 overflow-hidden rounded-2xl bg-muted sm:h-[330px]"><ItemImage src={item.imageUrl} title={item.title} url={item.url} letterClassName="text-7xl" /><div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/5 to-transparent" /><div className="absolute bottom-4 left-4 flex items-center gap-2 sm:bottom-6 sm:left-6"><Badge className="border border-white/40 bg-white/90 text-slate-700 hover:bg-white/90">{ITEM_TYPE_LABELS[item.type]}</Badge>{item.reminder && <Badge variant="outline" className="border-white/60 bg-white/15 text-white backdrop-blur"><Bell data-icon="inline-start" />{item.reminder.sentAt ? "Reminder sent" : "Reminder set"}</Badge>}</div><Button type="button" variant="ghost" size="icon" onClick={onToggleFavorite} aria-label={item.favorite ? "Remove from favorites" : "Add to favorites"} aria-pressed={item.favorite} className="absolute right-4 top-4 rounded-full bg-white/90 text-amber-500 shadow-sm hover:bg-white"><Star className={`size-4 ${item.favorite ? "fill-current" : ""}`} /></Button></div>
        <div className="mb-6 flex items-center gap-2 text-xs text-muted-foreground"><SiteIcon url={item.url} /><span>{site}</span>{item.organization && <><span>·</span><span>{item.organization}</span></>}<span>·</span><span>Saved {longDate(item.createdAt)}</span></div>
        <h1 className="max-w-3xl text-2xl font-semibold leading-tight tracking-[-0.04em] sm:text-[34px]">{item.title}</h1><p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">{item.description || "Add a little context to remember what made this one worth saving."}</p>
        <div className="mt-5 flex flex-wrap gap-2"><a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-3.5 text-xs font-medium text-white transition hover:bg-indigo-700">Open original<ExternalLink className="size-3.5" /></a><Button type="button" variant="outline" onClick={onEdit} className="h-9 rounded-lg"><Pencil data-icon="inline-start" />Edit details</Button><Button type="button" variant="outline" onClick={onShare} className="h-9 rounded-lg"><Share2 data-icon="inline-start" />Share link</Button><Button type="button" variant="outline" onClick={onToggleFavorite} className="h-9 rounded-lg"><Heart data-icon="inline-start" className={item.favorite ? "fill-rose-500 text-rose-500" : ""} />{item.favorite ? "Favorited" : "Favorite"}</Button></div>

        <Card className="mt-7 border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="pb-3"><div className="flex items-center justify-between gap-4"><div><CardTitle className="text-base">Your note</CardTitle><p className="mt-1 text-xs text-muted-foreground">A private thought to keep with this link.</p></div><Pencil className="size-4 text-muted-foreground" /></div></CardHeader><CardContent><Textarea value={note} onChange={(event) => { setNote(event.target.value); setNoteStatus("") }} onBlur={saveNote} maxLength={20000} rows={4} placeholder="Why did you save this? What should you remember?" className="resize-y border-0 bg-muted/45 focus-visible:ring-1 focus-visible:ring-indigo-500/35" /><p role="status" className="mt-2 text-[10px] text-muted-foreground">{noteStatus || "Saved when you click outside the note"}</p></CardContent></Card>

        {hasCitation(item.type) && <Card className="mt-4 border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="flex-row items-center justify-between gap-3 pb-3"><div><CardTitle className="text-base">Citation</CardTitle><p className="mt-1 text-xs text-muted-foreground">APA 7 style. Check it before you use it.</p></div><Button type="button" variant="outline" size="sm" onClick={copyCitation} className="rounded-lg"><Copy data-icon="inline-start" />{citationCopied ? "Copied" : "Copy"}</Button></CardHeader><CardContent><div className="rounded-lg bg-muted/45 p-3.5 text-sm leading-relaxed text-muted-foreground">{reference.segments.map((segment, index) => segment.italic ? <em key={index}>{segment.text}</em> : <span key={index}>{segment.text}</span>)}</div>{reference.incomplete && <p className="mt-2 text-[11px] text-amber-700 dark:text-amber-300">Incomplete: add {reference.missing.join(", ")} below for a full reference.</p>}<div className="mt-4 grid gap-3 sm:grid-cols-2">{citationField("authors", "Author(s), separated by ;", "Smith, J.; Doe, A.")}{citationField("publishedOn", "Publication date", "2026 or 2026-03-14")}{citationField("publisher", "Publisher or journal", "Publisher name")}{citationField("doi", "DOI", "10.0000/example")}</div></CardContent></Card>}
      </div>

      <aside className="flex flex-col gap-4">
        <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="pb-2"><CardTitle className="text-sm">Tags</CardTitle></CardHeader><CardContent><div className="flex flex-wrap gap-2">{item.tags.map((tag) => <Badge key={tag} variant="secondary" className="gap-1 rounded-md bg-muted/75 px-2 py-1 text-xs">{tag}<button type="button" disabled={pending} onClick={() => removeTag(tag)} aria-label={`Remove tag ${tag}`} className="ml-0.5 rounded-full text-muted-foreground hover:text-foreground"><X className="size-3" /></button></Badge>)}{item.tags.length === 0 && <span className="text-xs text-muted-foreground">No tags yet.</span>}</div><form onSubmit={addTag} className="mt-3 flex gap-2"><Input value={tagDraft} onChange={(event) => setTagDraft(event.target.value)} maxLength={50} placeholder="Add a tag" aria-label="New tag" className="h-8 text-xs" /><Button type="submit" variant="outline" size="icon-sm" disabled={pending} aria-label="Add tag" className="size-8"><Plus /></Button></form></CardContent></Card>
        <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="pb-2"><CardTitle className="text-sm">Reminder</CardTitle></CardHeader><CardContent>{item.reminder && <p className="mb-2 text-xs text-muted-foreground">{item.reminder.sentAt ? "Sent for " : "Emails you on "}<span className="font-medium text-foreground">{formatReminder(item.reminder.remindAt, timeZone)}</span></p>}<label className="flex items-center gap-2 text-xs text-muted-foreground"><CalendarDays className="size-4" />{item.reminder ? "Change to" : "Remind me on"}</label><div className="mt-2"><ReminderInputs value={reminder} onChange={setReminderDraft} compact /></div><div className="mt-2 flex items-center gap-3"><Button type="button" size="sm" variant="outline" disabled={pending || !reminder.date || !reminder.time} onClick={() => startTransition(async () => { await onSetReminder(reminder) })} className="h-8 rounded-lg text-xs">Save reminder</Button>{item.reminder && <button type="button" disabled={pending} onClick={() => startTransition(async () => { if (await onSetReminder(null)) setReminderDraft({ date: "", time: "" }) })} className="text-[11px] font-medium text-muted-foreground hover:text-foreground">Remove reminder</button>}</div><p className="mt-2 text-[10px] text-muted-foreground">Times are in your timezone ({timeZone.replaceAll("_", " ")}).</p></CardContent></Card>
        {item.type === "opportunity" && <Card className="border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-white shadow-none dark:border-indigo-950 dark:from-indigo-950/35 dark:to-card"><CardHeader className="pb-2"><CardTitle className="text-sm">Opportunity tracker</CardTitle><p className="text-xs text-muted-foreground">Keep an eye on application details and next steps.</p></CardHeader><CardContent>{application ? <><Badge variant="outline" className="mb-3 rounded-md border-indigo-100 bg-white text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-200">{APPLICATION_STATUS_LABELS[application.status]}</Badge><Button type="button" onClick={onOpenApplication} className="w-full rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">View application<ChevronRight data-icon="inline-end" /></Button></> : item.notApplying ? <><p className="mb-3 text-xs text-muted-foreground">You marked this as not applying, so it is hidden from Opportunities.</p><Button type="button" variant="outline" onClick={onRestoreOpportunity} className="w-full rounded-lg">Move back to Opportunities</Button></> : <Button type="button" onClick={onStartApplication} className="w-full rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"><Plus data-icon="inline-start" />Start application</Button>}</CardContent></Card>}
        <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="pb-2"><CardTitle className="text-sm">Link details</CardTitle></CardHeader><CardContent className="flex flex-col gap-3"><div className="flex justify-between gap-3 text-xs"><span className="text-muted-foreground">Type</span><span className="font-medium">{ITEM_TYPE_LABELS[item.type]}</span></div><div className="flex justify-between gap-3 text-xs"><span className="text-muted-foreground">Saved</span><span className="font-medium">{new Date(item.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span></div><a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-1 flex items-center gap-2 truncate border-t border-border/70 pt-3 text-xs text-indigo-600 hover:underline dark:text-indigo-300"><Link2 className="size-3.5 shrink-0" /><span className="truncate">{item.url}</span></a></CardContent></Card>
        <Button type="button" variant="ghost" onClick={() => setDeleteOpen(true)} className="justify-start rounded-lg text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/25"><Trash2 data-icon="inline-start" />Delete saved link</Button>
      </aside>
    </div>
    <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}><DialogContent className="sm:max-w-[420px]"><DialogHeader><DialogTitle>Delete this saved link?</DialogTitle><DialogDescription>This permanently removes “{item.title}” from your library, with its note and tags. This cannot be undone.</DialogDescription></DialogHeader><DialogFooter><Button type="button" variant="outline" onClick={() => setDeleteOpen(false)}>Keep link</Button><Button type="button" variant="destructive" disabled={pending} onClick={confirmDelete}>{pending ? "Deleting…" : "Delete link"}</Button></DialogFooter></DialogContent></Dialog>
  </div>
}
