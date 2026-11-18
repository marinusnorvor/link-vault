"use client"

import { useMemo, useState, useTransition } from "react"
import { ArrowLeft, ArrowUpRight, CalendarDays, Check, Circle, Columns3, FileText, List, Plus, Search, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ItemImage } from "@/components/link-vault/item-image"
import { siteLabel } from "@/components/link-vault/library-view"
import { APPLICATION_STATUSES, APPLICATION_STATUS_LABELS, isActiveStatus, type Application, type ApplicationStatus, type Item } from "@/lib/types"
import { daysBetween, todayIn, utcToZoned } from "@/lib/zoned-time"

const statusStyles: Record<ApplicationStatus, string> = {
  preparing: "border-indigo-100 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200",
  applied: "border-sky-100 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-200",
  interview: "border-violet-100 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/50 dark:text-violet-200",
  offer: "border-emerald-100 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200",
  rejected: "border-rose-100 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200",
}

// Days until the deadline, counted in the user's timezone (negative when overdue).
export function deadlineDays(deadline: string | null, timeZone: string): number | undefined {
  if (!deadline) return undefined
  return daysBetween(todayIn(timeZone), utcToZoned(deadline, timeZone).date)
}

export function deadlineDate(deadline: string | null, timeZone: string): string {
  return deadline ? utcToZoned(deadline, timeZone).date : ""
}

function relativeDeadline(days: number | undefined) {
  if (days === undefined) return "No deadline"
  if (days < 0) return `${Math.abs(days)} ${Math.abs(days) === 1 ? "day" : "days"} overdue`
  if (days === 0) return "Due today"
  return `in ${days} ${days === 1 ? "day" : "days"}`
}

// Red when overdue, amber within 7 days.
function deadlineTone(days: number | undefined) {
  if (days === undefined) return "text-muted-foreground"
  if (days < 0) return "text-rose-600 dark:text-rose-300"
  if (days <= 7) return "text-amber-700 dark:text-amber-300"
  return "text-muted-foreground"
}

function shortDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

function organizationOf(item?: Item) {
  return item ? item.organization || siteLabel(item) : ""
}

function Preview({ link, title, className = "" }: { link?: Item; title: string; className?: string }) {
  return <span className={`relative flex shrink-0 overflow-hidden rounded-xl ${className}`}><ItemImage src={link?.imageUrl} title={title} url={link?.url ?? ""} letterClassName="text-xl" /></span>
}

export type StartInput = { deadline: string; starterChecklist: boolean }

export function StartDialog({ open, onOpenChange, onStart, title }: { open: boolean; onOpenChange: (open: boolean) => void; onStart: (input: StartInput) => Promise<string | null>; title: string }) {
  const [deadline, setDeadline] = useState("")
  const [starterChecklist, setStarterChecklist] = useState(true)
  const [error, setError] = useState("")
  const [pending, startTransition] = useTransition()
  const close = (value: boolean) => { if (!value) { setDeadline(""); setStarterChecklist(true); setError("") } onOpenChange(value) }
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    startTransition(async () => {
      const failure = await onStart({ deadline, starterChecklist })
      if (failure) setError(failure)
      else close(false)
    })
  }
  return <Dialog open={open} onOpenChange={close}><DialogContent className="sm:max-w-[420px]"><form onSubmit={submit} className="flex flex-col gap-4"><DialogHeader><DialogTitle>Start an application</DialogTitle><DialogDescription>Set a deadline for {title || "this opportunity"}. You can add requirements and notes next.</DialogDescription></DialogHeader><label className="flex flex-col gap-2 text-xs font-medium">Deadline <span className="text-[10px] font-normal text-muted-foreground">Optional. Counts until the end of that day in your timezone.</span><Input type="date" value={deadline} onChange={(event) => setDeadline(event.target.value)} /></label><label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" checked={starterChecklist} onChange={(event) => setStarterChecklist(event.target.checked)} className="size-4 accent-indigo-600" />Add a starter checklist <span className="font-normal text-muted-foreground">(requirements, materials, submit)</span></label>{error && <p role="alert" className="text-xs text-rose-600">{error}</p>}<DialogFooter><Button type="button" variant="outline" onClick={() => close(false)}>Cancel</Button><Button type="submit" disabled={pending} className="bg-indigo-600 text-white hover:bg-indigo-700">{pending ? "Creating…" : "Create application"}</Button></DialogFooter></form></DialogContent></Dialog>
}

// Saved items of type Opportunity with no application that the user has not dismissed.
export function OpportunitiesView({ items, onOpen, onStart, onNotApplying }: { items: Item[]; onOpen: (item: Item) => void; onStart: (itemId: string, input: StartInput) => Promise<string | null>; onNotApplying: (itemId: string) => void }) {
  const [startItem, setStartItem] = useState<Item>()
  return <div className="mx-auto w-full max-w-[1440px] px-5 pb-10 pt-8 sm:px-8 lg:px-10">
    <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="mb-2 flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-300"><Search className="size-3.5" /> OPPORTUNITIES</div><h1 className="text-3xl font-semibold tracking-[-0.045em] sm:text-[34px]">Worth a closer look</h1><p className="mt-2 text-sm text-muted-foreground">Saved opportunities you haven&apos;t applied to yet.</p></div><span className="text-xs text-muted-foreground">{items.length} saved {items.length === 1 ? "opportunity" : "opportunities"}</span></div>
    {items.length ? <div className="flex flex-col gap-3">{items.map((item) => <Card key={item.id} className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5"><button type="button" onClick={() => onOpen(item)} className="flex min-w-0 flex-1 items-center gap-4 text-left"><Preview link={item} title={item.title} className="size-[68px]" /><span className="min-w-0"><span className="block truncate text-sm font-semibold">{item.title}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{item.organization ? <>{item.organization} <span className="px-1">·</span> </> : null}{siteLabel(item)}</span><span className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><CalendarDays className="size-3.5" />Saved {shortDate(item.createdAt)}</span></span></button><div className="flex shrink-0 items-center gap-2 pl-[84px] sm:pl-0"><Button type="button" size="sm" onClick={() => setStartItem(item)} className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Start application</Button><Button type="button" size="sm" variant="ghost" onClick={() => onNotApplying(item.id)} className="rounded-lg text-muted-foreground">Not applying</Button></div></CardContent></Card>)}</div> : <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-border text-center"><span className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300"><Search className="size-5" /></span><p className="font-semibold">You&apos;re all caught up</p><p className="mt-1 max-w-sm text-sm text-muted-foreground">Links you save with the type Opportunity show up here until you start an application or mark them as not applying.</p></div>}
    <StartDialog open={Boolean(startItem)} onOpenChange={(open) => { if (!open) setStartItem(undefined) }} title={startItem?.title ?? ""} onStart={(input) => startItem ? onStart(startItem.id, input) : Promise.resolve(null)} />
  </div>
}

function progressOf(application: Application) {
  const done = application.checklist.filter((entry) => entry.done).length
  return { done, total: application.checklist.length }
}

function ApplicationCard({ application, item, timeZone, onOpen }: { application: Application; item?: Item; timeZone: string; onOpen: () => void }) {
  const { done, total } = progressOf(application)
  const days = deadlineDays(application.deadline, timeZone)
  const title = item?.title ?? "Saved opportunity"
  return <button type="button" onClick={onOpen} className="w-full rounded-xl border border-border/75 bg-card p-3 text-left shadow-sm transition hover:border-indigo-200 hover:shadow-md"><span className="flex items-center gap-3"><Preview link={item} title={title} className="size-10" /><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{title}</span><span className="mt-1 block truncate text-[11px] text-muted-foreground">{organizationOf(item)}</span></span></span><span className={`mt-3 flex items-center justify-between gap-2 text-[11px] font-medium ${deadlineTone(days)}`}><span>{relativeDeadline(days)}</span><span className="text-muted-foreground">{done}/{total} complete</span></span></button>
}

export function ApplicationsView({ applications, items, timeZone, onOpen }: { applications: Application[]; items: Item[]; timeZone: string; onOpen: (application: Application) => void }) {
  const [layout, setLayout] = useState<"table" | "board">("table")
  const [filter, setFilter] = useState<ApplicationStatus | "all">("all")
  const [sortOrder, setSortOrder] = useState<"soonest" | "latest">("soonest")
  const itemFor = (application: Application) => items.find((item) => item.id === application.itemId)
  const filtered = useMemo(() => applications
    .filter((application) => filter === "all" || application.status === filter)
    .sort((a, b) => {
      // Applications without a deadline go last either way.
      if (!a.deadline || !b.deadline) return a.deadline ? -1 : b.deadline ? 1 : 0
      return (sortOrder === "soonest" ? 1 : -1) * a.deadline.localeCompare(b.deadline)
    }), [applications, filter, sortOrder])
  return <div className="mx-auto w-full max-w-[1440px] px-5 pb-10 pt-8 sm:px-8 lg:px-10">
    <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="mb-2 flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-300"><FileText className="size-3.5" /> APPLICATIONS</div><h1 className="text-3xl font-semibold tracking-[-0.045em] sm:text-[34px]">My applications</h1><p className="mt-2 text-sm text-muted-foreground">Every next step, in one calm place.</p></div><div className="flex items-center gap-2"><span className="mr-1 text-xs text-muted-foreground">{applications.filter((application) => isActiveStatus(application.status)).length} active</span><Button type="button" size="sm" variant={layout === "table" ? "secondary" : "outline"} onClick={() => setLayout("table")} aria-label="Table view" aria-pressed={layout === "table"}><List /></Button><Button type="button" size="sm" variant={layout === "board" ? "secondary" : "outline"} onClick={() => setLayout("board")} aria-label="Board view" aria-pressed={layout === "board"}><Columns3 /></Button></div></div>
    <div className="mb-5 flex flex-col gap-3"><div className="flex flex-wrap gap-2">{(["all", ...APPLICATION_STATUSES] as const).map((status) => <Button key={status} type="button" size="sm" variant={filter === status ? "secondary" : "outline"} onClick={() => setFilter(status)} aria-pressed={filter === status} className={`h-8 rounded-full px-3 text-xs ${filter === status ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200" : ""}`}>{status === "all" ? "All" : APPLICATION_STATUS_LABELS[status]}</Button>)}</div><label className="flex items-center gap-2 text-xs text-muted-foreground">Sort by deadline<select value={sortOrder} onChange={(event) => setSortOrder(event.target.value as "soonest" | "latest")} className="h-8 rounded-lg border border-border bg-card px-2 text-xs text-foreground"><option value="soonest">Soonest first</option><option value="latest">Latest first</option></select></label></div>
    {layout === "board" ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">{APPLICATION_STATUSES.filter((status) => filter === "all" || filter === status).map((status) => <section key={status} className="min-w-0 rounded-2xl bg-muted/40 p-3"><div className="mb-3 flex items-center justify-between px-1"><Badge variant="outline" className={`rounded-md ${statusStyles[status]}`}>{APPLICATION_STATUS_LABELS[status]}</Badge><span className="text-[11px] text-muted-foreground">{filtered.filter((application) => application.status === status).length}</span></div><div className="flex flex-col gap-2">{filtered.filter((application) => application.status === status).map((application) => <ApplicationCard key={application.id} application={application} item={itemFor(application)} timeZone={timeZone} onOpen={() => onOpen(application)} />)}</div></section>)}</div> : <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm shadow-slate-900/[0.02]"><div className="hidden grid-cols-[minmax(220px,1.8fr)_minmax(150px,1fr)_110px_150px_110px_120px] gap-4 border-b border-border/70 bg-muted/35 px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground lg:grid"><span>Application</span><span>Organization</span><span>Status</span><span>Deadline</span><span>Checklist</span><span>Last updated</span></div>{filtered.map((application) => { const item = itemFor(application); const { done, total } = progressOf(application); const days = deadlineDays(application.deadline, timeZone); const title = item?.title ?? "Saved opportunity"; return <button key={application.id} type="button" onClick={() => onOpen(application)} className="grid w-full grid-cols-1 gap-3 border-b border-border/60 px-4 py-4 text-left transition-colors last:border-b-0 hover:bg-muted/35 sm:px-5 lg:grid-cols-[minmax(220px,1.8fr)_minmax(150px,1fr)_110px_150px_110px_120px] lg:items-center lg:gap-4"><span className="flex min-w-0 items-center gap-3"><Preview link={item} title={title} className="size-10" /><span className="truncate text-sm font-semibold">{title}</span></span><span className="truncate pl-[52px] text-xs text-muted-foreground lg:pl-0">{organizationOf(item)}</span><span className="pl-[52px] lg:pl-0"><Badge variant="outline" className={`rounded-md font-medium ${statusStyles[application.status]}`}>{APPLICATION_STATUS_LABELS[application.status]}</Badge></span><span className={`flex items-center gap-2 pl-[52px] text-xs font-medium lg:pl-0 ${deadlineTone(days)}`}><CalendarDays className="size-3.5" />{relativeDeadline(days)}</span><span className="pl-[52px] text-xs text-muted-foreground lg:pl-0">{done}/{total}</span><span className="pl-[52px] text-xs text-muted-foreground lg:pl-0">{shortDate(application.updatedAt)}</span></button> })}{filtered.length === 0 && <p className="p-10 text-center text-sm text-muted-foreground">{applications.length === 0 ? "No applications yet. Start one from the Opportunities page." : "No applications in this status yet."}</p>}</div>}
    <p className="mt-4 flex items-center gap-2 text-[11px] text-muted-foreground"><span className="size-2 rounded-full bg-rose-400" />Overdue <span className="ml-2 size-2 rounded-full bg-amber-400" />Due within 7 days</p>
  </div>
}

export type ApplicationEdit = { status: ApplicationStatus; deadline: string; appliedOn: string; notes: string }

type ApplicationDetailProps = {
  application: Application
  item?: Item
  timeZone: string
  onBack: () => void
  onSave: (input: ApplicationEdit) => Promise<boolean>
  onAddEntry: (label: string) => Promise<boolean>
  onToggleEntry: (entryId: string, done: boolean) => void
  onRemoveEntry: (entryId: string) => void
  onOpenLink: (item: Item) => void
}

export function ApplicationDetail({ application, item, timeZone, onBack, onSave, onAddEntry, onToggleEntry, onRemoveEntry, onOpenLink }: ApplicationDetailProps) {
  const [newRequirement, setNewRequirement] = useState("")
  const [notes, setNotes] = useState(application.notes ?? "")
  const [pending, startTransition] = useTransition()
  const { done, total } = progressOf(application)
  const progress = total ? Math.round((done / total) * 100) : 0
  const days = deadlineDays(application.deadline, timeZone)
  const current: ApplicationEdit = { status: application.status, deadline: deadlineDate(application.deadline, timeZone), appliedOn: application.appliedOn ?? "", notes: application.notes ?? "" }
  const save = (patch: Partial<ApplicationEdit>) => startTransition(async () => { await onSave({ ...current, ...patch }) })
  const saveNotes = () => { if (notes.trim() !== (application.notes ?? "")) save({ notes }) }
  const addRequirement = () => startTransition(async () => { const text = newRequirement.trim(); if (text && await onAddEntry(text)) setNewRequirement("") })
  const title = item?.title ?? "Saved opportunity"
  return <div className="mx-auto w-full max-w-[1120px] px-5 pb-10 pt-7 sm:px-8 lg:px-10"><button type="button" onClick={onBack} className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-4" />Back to applications</button><div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.85fr)]"><div className="min-w-0"><div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="mb-3 flex flex-wrap items-center gap-2"><Badge variant="outline" className={`rounded-md ${statusStyles[application.status]}`}>{APPLICATION_STATUS_LABELS[application.status]}</Badge>{application.deadline && <span className={`flex items-center gap-1.5 text-xs font-medium ${deadlineTone(days)}`}><CalendarDays className="size-3.5" />{relativeDeadline(days)}</span>}</div><h1 className="text-2xl font-semibold tracking-[-0.04em] sm:text-[30px]">{title}</h1><p className="mt-2 text-sm text-muted-foreground">{organizationOf(item)}</p></div>{item && <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 text-xs font-medium transition hover:bg-muted">Open original<ArrowUpRight className="size-3.5" /></a>}</div>
    {item && <button type="button" onClick={() => onOpenLink(item)} className="mb-6 flex w-full items-center gap-3 rounded-xl border border-border/75 bg-card p-3 text-left transition hover:border-indigo-200 hover:bg-muted/40"><Preview link={item} title={item.title} className="size-14" /><span className="min-w-0 flex-1"><span className="block text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">SAVED LINK</span><span className="mt-1 block truncate text-sm font-semibold">{item.title}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{siteLabel(item)}</span></span><ArrowUpRight className="size-4 text-muted-foreground" /></button>}
    <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="pb-2"><div className="flex items-center justify-between gap-4"><div><CardTitle className="text-base">Requirements</CardTitle><p className="mt-1 text-xs text-muted-foreground">A little progress adds up. You&apos;ve got this.</p></div><span className="text-sm font-semibold text-indigo-600 dark:text-indigo-300">{progress}%</span></div></CardHeader><CardContent><div role="progressbar" aria-label="Requirements completed" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="mb-4 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${progress}%` }} /></div><div className="flex flex-col gap-1">{application.checklist.map((entry) => <div key={entry.id} className="group flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-muted/50"><button type="button" onClick={() => onToggleEntry(entry.id, !entry.done)} aria-label={`${entry.done ? "Mark incomplete" : "Mark complete"}: ${entry.label}`} aria-pressed={entry.done} className={`flex size-5 shrink-0 items-center justify-center rounded-full border transition ${entry.done ? "border-indigo-600 bg-indigo-600 text-white" : "border-border text-transparent hover:border-indigo-400"}`}>{entry.done ? <Check className="size-3" /> : <Circle className="size-3" />}</button><span className={`flex-1 text-sm ${entry.done ? "text-muted-foreground line-through" : "text-foreground"}`}>{entry.label}</span><Button type="button" variant="ghost" size="icon-xs" aria-label={`Remove ${entry.label}`} onClick={() => onRemoveEntry(entry.id)} className="text-muted-foreground opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"><Trash2 className="size-3.5" /></Button></div>)}{total === 0 && <p className="px-2 py-2 text-xs text-muted-foreground">No requirements yet. Add the first one below.</p>}</div><form className="mt-3 flex gap-2 border-t border-border/70 pt-4" onSubmit={(event) => { event.preventDefault(); addRequirement() }}><input value={newRequirement} onChange={(event) => setNewRequirement(event.target.value)} maxLength={300} placeholder="Add a requirement" aria-label="New requirement" className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm outline-none placeholder:text-muted-foreground focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/15" /><Button type="submit" variant="outline" size="sm" disabled={pending} className="rounded-lg"><Plus className="size-4" />Add</Button></form></CardContent></Card></div>
    <div className="flex flex-col gap-4"><Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="pb-2"><CardTitle className="text-base">Application details</CardTitle></CardHeader><CardContent className="flex flex-col gap-4"><label className="flex flex-col gap-2 text-xs font-medium">Status<select value={application.status} disabled={pending} onChange={(event) => save({ status: event.target.value as ApplicationStatus })} className="h-10 rounded-lg border border-border bg-background px-3 text-sm font-normal outline-none focus:border-indigo-400">{APPLICATION_STATUSES.map((status) => <option key={status} value={status}>{APPLICATION_STATUS_LABELS[status]}</option>)}</select></label><label className="flex flex-col gap-2 text-xs font-medium">Deadline<input type="date" value={current.deadline} disabled={pending} onChange={(event) => save({ deadline: event.target.value })} className="h-10 rounded-lg border border-border bg-background px-3 text-sm font-normal outline-none focus:border-indigo-400" /></label><label className="flex flex-col gap-2 text-xs font-medium">Applied date <span className="text-[10px] font-normal text-muted-foreground">Optional</span><input type="date" value={current.appliedOn} disabled={pending} onChange={(event) => save({ appliedOn: event.target.value })} className="h-10 rounded-lg border border-border bg-background px-3 text-sm font-normal outline-none focus:border-indigo-400" /></label></CardContent></Card><Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="pb-2"><CardTitle className="text-base">Private notes</CardTitle></CardHeader><CardContent><textarea value={notes} onChange={(event) => setNotes(event.target.value)} onBlur={saveNotes} maxLength={20000} rows={5} placeholder="Ideas, reminders, and next steps..." className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2.5 text-sm leading-relaxed outline-none placeholder:text-muted-foreground focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/15" /><p className="mt-2 text-[11px] text-muted-foreground">Only you can see these notes. Saved when you click outside the box.</p></CardContent></Card></div></div></div>
}
