"use client"

import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react"
import { ArrowDownToLine, ArrowUpRight, Bell, Check, Copy, HelpCircle, Plus, Settings2, ShieldCheck, UserRound, Users, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import type { Invite, ProfileAnswer, SharedRequest } from "@/lib/mock-data"
import { signOut } from "@/app/login/actions"
import type { CurrentProfile } from "@/lib/profile-display"
import { timeZoneOptions } from "@/lib/timezone"
import { saveDisplayName, saveTimezone } from "@/app/settings/actions"
import { DISPLAY_NAME_MAX } from "@/lib/display-name"

function SectionHeading({ eyebrow, title, description, trailing }: { eyebrow: string; title: string; description: string; trailing?: React.ReactNode }) {
  return <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="mb-2 text-xs font-medium text-indigo-600 dark:text-indigo-300">{eyebrow}</div><h1 className="text-3xl font-semibold tracking-[-0.045em] sm:text-[34px]">{title}</h1><p className="mt-2 text-sm text-muted-foreground">{description}</p></div>{trailing}</div>
}

function SharedCard({ request, onAccept, onDecline, onCopy }: { request: SharedRequest; onAccept?: () => void; onDecline?: () => void; onCopy?: () => void }) {
  return <Card className="overflow-hidden border-border/75 bg-card p-0 shadow-sm shadow-slate-900/[0.02]">
    <div className="relative h-36 overflow-hidden bg-muted"><img src={request.image} alt="" loading="lazy" className="size-full object-cover" /><Badge variant="outline" className="absolute bottom-3 left-3 border-white/50 bg-white/90 text-slate-700 backdrop-blur-sm">Shared link</Badge></div>
    <CardContent className="p-4">
      <div className="mb-2 flex items-center gap-2 text-[11px] text-muted-foreground"><span className={`flex size-6 items-center justify-center rounded-full text-[9px] font-semibold ${request.color}`}>{request.initials}</span><span className="font-medium text-foreground">{request.sender}</span><span>·</span><span>{request.sentAt}</span></div>
      <h3 className="line-clamp-2 text-sm font-semibold leading-5">{request.title}</h3><p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{request.description}</p>
      <p className="mt-3 rounded-lg bg-muted/55 px-3 py-2 text-xs italic leading-relaxed text-muted-foreground">“{request.message}”</p>
      <div className="mt-4 flex items-center gap-2">
        {request.status === "Pending" && onAccept && onDecline ? <><Button type="button" size="sm" className="flex-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700" onClick={onAccept}><Check data-icon="inline-start" />Add to my library</Button><Button type="button" size="sm" variant="outline" aria-label="Decline share" onClick={onDecline} className="rounded-lg"><X /></Button></> : <><Badge variant="secondary" className="rounded-md">{request.status === "Accepted" ? "Added to library" : request.status}</Badge><Button type="button" size="sm" variant="ghost" className="ml-auto rounded-lg" onClick={onCopy}><Copy data-icon="inline-start" />Copy link</Button></>}
      </div>
    </CardContent>
  </Card>
}

export function SharedInboxView({ requests, onAccept, onDecline, onCopy }: { requests: SharedRequest[]; onAccept: (request: SharedRequest) => void; onDecline: (id: string) => void; onCopy: (url: string) => void }) {
  const inbound = requests.filter((request) => request.direction === "inbound")
  const outbound = requests.filter((request) => request.direction === "outbound")
  const pendingCount = inbound.filter((request) => request.status === "Pending").length
  return <div className="mx-auto w-full max-w-[1440px] px-5 pb-10 pt-8 sm:px-8 lg:px-10">
    <SectionHeading eyebrow="A LITTLE KNOWLEDGE GOES A LONG WAY" title="Shared with you" description="Good finds from your people, all in one place." trailing={<span className="flex items-center gap-2 text-xs text-muted-foreground"><span className="flex size-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Users className="size-4" /></span>{pendingCount} waiting for you</span>} />
    <Tabs defaultValue="received" className="w-full"><TabsList className="mb-6 h-10 w-full justify-start gap-1 rounded-xl bg-muted/60 p-1 sm:w-auto"><TabsTrigger value="received" className="rounded-lg px-4">Received <span className="ml-1 rounded-full bg-background/70 px-1.5 py-0.5 text-[10px]">{pendingCount}</span></TabsTrigger><TabsTrigger value="sent" className="rounded-lg px-4">Sent by you <span className="ml-1 rounded-full bg-background/70 px-1.5 py-0.5 text-[10px]">{outbound.length}</span></TabsTrigger></TabsList>
      <TabsContent value="received" className="mt-0"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{inbound.map((request) => <SharedCard key={request.id} request={request} onAccept={() => onAccept(request)} onDecline={() => onDecline(request.id)} />)}</div>{inbound.length === 0 && <div className="rounded-2xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">No shared links yet. Your next good find could start a chain.</div>}</TabsContent>
      <TabsContent value="sent" className="mt-0"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{outbound.map((request) => <SharedCard key={request.id} request={request} onCopy={() => onCopy(`https://${request.site}`)} />)}</div>{outbound.length === 0 && <div className="rounded-2xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">Links you share will appear here.</div>}</TabsContent>
    </Tabs>
  </div>
}

function AnswerEditor({ open, onOpenChange, initialAnswer, onSave }: { open: boolean; onOpenChange: (open: boolean) => void; initialAnswer?: ProfileAnswer; onSave: (answer: Omit<ProfileAnswer, "id">, id?: string) => void }) {
  const [label, setLabel] = useState(initialAnswer?.label ?? "")
  const [category, setCategory] = useState(initialAnswer?.category ?? "Bio")
  const [text, setText] = useState(initialAnswer?.text ?? "")
  const [error, setError] = useState("")
  const close = (value: boolean) => { if (!value) setError(""); onOpenChange(value) }
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!label.trim() || !text.trim()) { setError("Add a title and your response before saving."); return }
    onSave({ label: label.trim(), category, text: text.trim() }, initialAnswer?.id)
    close(false)
  }
  return <Dialog open={open} onOpenChange={close}><DialogContent className="sm:max-w-[520px]"><form onSubmit={submit} className="flex flex-col gap-4"><DialogHeader><DialogTitle>{initialAnswer ? "Edit profile answer" : "Add a profile answer"}</DialogTitle><DialogDescription>Keep reusable details here for applications, introductions, and bios.</DialogDescription></DialogHeader><label className="flex flex-col gap-2 text-xs font-medium">Answer title<Input autoFocus value={label} onChange={(event) => setLabel(event.target.value)} placeholder="e.g. Research interests" /></label><label className="flex flex-col gap-2 text-xs font-medium">Category<select value={category} onChange={(event) => setCategory(event.target.value)} className="h-9 rounded-lg border border-input bg-background px-3 text-sm font-normal outline-none focus:border-indigo-400"><option>Bio</option><option>Education</option><option>Essay answers</option><option>Other</option></select></label><label className="flex flex-col gap-2 text-xs font-medium">Your answer<Textarea value={text} onChange={(event) => setText(event.target.value)} rows={5} placeholder="Write an answer you might want to reuse..." className="resize-y" /></label>{error && <p role="alert" className="text-xs text-rose-600">{error}</p>}<DialogFooter className="mt-1"><Button type="button" variant="outline" onClick={() => close(false)}>Cancel</Button><Button type="submit" className="bg-indigo-600 text-white hover:bg-indigo-700">Save answer</Button></DialogFooter></form></DialogContent></Dialog>
}

export function ProfileAnswersView({ profile, answers, invites, onSaveAnswer, onCreateInvite, onCopy, onEditProfile }: { profile: CurrentProfile; onEditProfile: () => void; answers: ProfileAnswer[]; invites: Invite[]; onSaveAnswer: (answer: Omit<ProfileAnswer, "id">, id?: string) => void; onCreateInvite: () => Invite; onCopy: (value: string) => void }) {
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<ProfileAnswer>()
  const [invite, setInvite] = useState<Invite>()
  const startEdit = (answer?: ProfileAnswer) => { setEditing(answer); setEditorOpen(true) }
  const generateInvite = () => { setInvite(onCreateInvite()) }
  return <div className="mx-auto w-full max-w-[1440px] px-5 pb-10 pt-8 sm:px-8 lg:px-10">
    <SectionHeading eyebrow="YOUR WORDS, READY WHEN YOU ARE" title="Profile & answers" description="A small collection of the details you reach for most." trailing={<span className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs text-muted-foreground"><span className="size-2 rounded-full bg-emerald-500" />Only visible to you</span>} />
    <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section><div className="mb-4 flex items-center justify-between"><div><h2 className="text-sm font-semibold">Saved profile answers</h2><p className="mt-1 text-xs text-muted-foreground">Reusable snippets for your next application.</p></div><Button type="button" size="sm" onClick={() => startEdit()} className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"><Plus data-icon="inline-start" />Add answer</Button></div><div className="flex flex-col gap-3">{answers.map((answer) => <Card key={answer.id} className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="flex-row items-start justify-between gap-3 pb-2"><div className="min-w-0"><Badge variant="secondary" className="mb-2 rounded-md bg-indigo-50 text-[10px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200">{answer.category}</Badge><CardTitle className="text-sm">{answer.label}</CardTitle></div><Button type="button" size="sm" variant="outline" onClick={() => startEdit(answer)} className="shrink-0 rounded-lg">Edit</Button></CardHeader><CardContent><p className="text-sm leading-relaxed text-muted-foreground">{answer.text}</p></CardContent></Card>)}{answers.length === 0 && <div className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">No saved answers yet. Add one you often find yourself writing.</div>}</div></section>
      <aside className="flex flex-col gap-5">
        <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader><div className="mb-1 flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><UserRound className="size-4" /></div><CardTitle className="text-base">Your profile</CardTitle><CardDescription>A little context about you.</CardDescription></CardHeader><CardContent className="flex flex-col gap-4"><div><p className="text-xs text-muted-foreground">Name</p><p className="mt-1 text-sm font-medium">{profile.displayName?.trim() || "Not set"}</p></div><div><p className="text-xs text-muted-foreground">Email</p><p className="mt-1 text-sm font-medium">{profile.email}</p></div><div><p className="text-xs text-muted-foreground">Workspace</p><p className="mt-1 text-sm font-medium">Personal workspace</p></div><Button type="button" variant="outline" size="sm" onClick={onEditProfile} className="mt-1 rounded-lg">Edit profile</Button></CardContent></Card>
        <Card className="border-indigo-100 bg-indigo-50/50 shadow-none dark:border-indigo-950 dark:bg-indigo-950/25"><CardHeader><div className="mb-1 flex size-9 items-center justify-center rounded-xl bg-white text-indigo-600 dark:bg-indigo-950"><Users className="size-4" /></div><CardTitle className="text-base">Invite a friend</CardTitle><CardDescription>Share the calm of a well-organized reading list.</CardDescription></CardHeader><CardContent><Button type="button" size="sm" onClick={generateInvite} className="w-full rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"><Plus data-icon="inline-start" />Create invite link</Button>{invite && <div className="mt-3 rounded-lg border border-indigo-100 bg-white p-3 dark:border-indigo-900 dark:bg-card"><p className="text-[11px] text-muted-foreground">Your new invite link</p><div className="mt-1 flex items-center gap-2"><code className="min-w-0 flex-1 truncate text-xs text-indigo-700 dark:text-indigo-300">{invite.url}</code><Button type="button" variant="ghost" size="icon-sm" aria-label="Copy invite link" onClick={() => onCopy(invite.url)}><Copy /></Button></div></div>}</CardContent></Card>
        <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="pb-3"><CardTitle className="text-sm">Invite links</CardTitle></CardHeader><CardContent className="flex flex-col gap-3">{invites.map((item) => <div key={item.id} className="flex items-center gap-2"><span className={`size-2 shrink-0 rounded-full ${item.status === "Unused" ? "bg-emerald-500" : item.status === "Used" ? "bg-indigo-500" : "bg-slate-300"}`} /><span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{item.url}</span><span className="shrink-0 text-[10px] text-muted-foreground">{item.status}</span></div>)}</CardContent></Card>
      </aside>
    </div>
    <AnswerEditor key={editing?.id ?? "new"} open={editorOpen} onOpenChange={setEditorOpen} initialAnswer={editing} onSave={onSaveAnswer} />
  </div>
}

// Display name with its own Save button. Empty is allowed and clears the name.
function DisplayNameSetting({ initial, focus, onFocused }: { initial: string | null; focus: boolean; onFocused?: () => void }) {
  const [saved, setSaved] = useState(initial ?? "")
  const [value, setValue] = useState(initial ?? "")
  const [status, setStatus] = useState<{ kind: "saved" | "error"; text: string }>()
  const [pending, startTransition] = useTransition()
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!focus) return
    inputRef.current?.focus()
    onFocused?.()
  }, [focus, onFocused])
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setStatus(undefined)
    startTransition(async () => {
      const result = await saveDisplayName(value)
      if (result.ok) {
        setSaved(result.displayName ?? "")
        setValue(result.displayName ?? "")
        setStatus({ kind: "saved", text: result.displayName ? "Saved" : "Name cleared" })
      } else {
        setStatus({ kind: "error", text: result.error })
      }
    })
  }
  return <form onSubmit={submit} className="sm:col-span-2"><label htmlFor="display-name-setting" className="text-xs text-muted-foreground">Display name</label><div className="mt-1.5 flex gap-2"><Input ref={inputRef} id="display-name-setting" value={value} maxLength={DISPLAY_NAME_MAX} placeholder="How your name appears in Link Vault" autoComplete="name" onChange={(event) => { setValue(event.target.value); setStatus(undefined) }} className="h-9 max-w-sm bg-background" /><Button type="submit" variant="outline" disabled={pending || value.trim() === saved} className="rounded-lg">{pending ? "Saving…" : "Save"}</Button></div>{status && <p role={status.kind === "error" ? "alert" : "status"} className={`mt-1.5 text-xs ${status.kind === "error" ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}`}>{status.text}</p>}</form>
}

// Saves on change. The server validates the value again before storing it.
function TimezoneSetting({ initial }: { initial: string }) {
  const [timezone, setTimezone] = useState(initial)
  const [status, setStatus] = useState<{ kind: "saved" | "error"; text: string }>()
  const [pending, startTransition] = useTransition()
  const options = useMemo(() => timeZoneOptions(initial), [initial])
  const change = (value: string) => {
    const previous = timezone
    setTimezone(value)
    setStatus(undefined)
    startTransition(async () => {
      const result = await saveTimezone(value)
      if (result.ok) {
        setTimezone(result.timezone)
        setStatus({ kind: "saved", text: "Saved" })
      } else {
        setTimezone(previous)
        setStatus({ kind: "error", text: result.error })
      }
    })
  }
  return <div className="flex items-center justify-between gap-5 py-4 last:pb-0"><div><p className="text-sm font-medium"><label htmlFor="timezone-setting">Timezone</label></p><p className="mt-1 text-xs text-muted-foreground">Used for reminder dates and times.</p>{status && <p role={status.kind === "error" ? "alert" : "status"} className={`mt-1 text-xs ${status.kind === "error" ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}`}>{status.text}</p>}</div><select id="timezone-setting" value={timezone} disabled={pending} onChange={(event) => change(event.target.value)} className="h-9 max-w-[55%] rounded-lg border border-border bg-background px-3 text-xs outline-none disabled:opacity-60">{options.map((zone) => <option key={zone} value={zone}>{zone.replaceAll("_", " ")}</option>)}</select></div>
}

export function SettingsView({ profile, dark, onThemeChange, onExport, focusDisplayName = false, onDisplayNameFocused }: { profile: CurrentProfile; focusDisplayName?: boolean; onDisplayNameFocused?: () => void; dark: boolean; onThemeChange: (enabled: boolean) => void; onExport: () => void }) {
  const [emailAlerts, setEmailAlerts] = useState(true)
  const [deadlineReminders, setDeadlineReminders] = useState(true)
  const [sharedAlerts, setSharedAlerts] = useState(true)
  return <div className="mx-auto w-full max-w-[1120px] px-5 pb-10 pt-8 sm:px-8 lg:px-10">
    <SectionHeading eyebrow="MAKE IT FEEL LIKE YOURS" title="Settings" description="A few thoughtful choices for how Link Vault works for you." />
    <div className="flex flex-col gap-5">
      <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader><div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><UserRound className="size-4" /></div><CardTitle className="text-base">Account</CardTitle><CardDescription>Your basic account details.</CardDescription></CardHeader><CardContent className="grid gap-5 sm:grid-cols-2"><DisplayNameSetting initial={profile.displayName} focus={focusDisplayName} onFocused={onDisplayNameFocused} /><div><p className="text-xs text-muted-foreground">Email address</p><p className="mt-1.5 text-sm font-medium">{profile.email}</p></div><form action={signOut}><Button type="submit" variant="outline" className="rounded-lg">Sign out</Button></form></CardContent></Card>
      <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader><div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Bell className="size-4" /></div><CardTitle className="text-base">Notifications</CardTitle><CardDescription>Choose what you&apos;d like a gentle nudge about.</CardDescription></CardHeader><CardContent className="divide-y divide-border/70">{[["Email updates", "A monthly note with new features and little improvements.", emailAlerts, setEmailAlerts], ["Deadline reminders", "A heads-up when an opportunity deadline is getting close.", deadlineReminders, setDeadlineReminders], ["Shared links", "Let me know when someone shares something with me.", sharedAlerts, setSharedAlerts]].map(([title, description, checked, setChecked]) => <div key={String(title)} className="flex items-center justify-between gap-5 py-4 first:pt-0 last:pb-0"><div><p className="text-sm font-medium">{String(title)}</p><p className="mt-1 text-xs text-muted-foreground">{String(description)}</p></div><Switch checked={Boolean(checked)} onCheckedChange={setChecked as (value: boolean) => void} aria-label={String(title)} /></div>)}</CardContent></Card>
      <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader><div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Settings2 className="size-4" /></div><CardTitle className="text-base">Preferences</CardTitle><CardDescription>Make your workspace a little more comfortable.</CardDescription></CardHeader><CardContent className="divide-y divide-border/70"><div className="flex items-center justify-between gap-5 py-4 first:pt-0"><div><p className="text-sm font-medium">Dark appearance</p><p className="mt-1 text-xs text-muted-foreground">A softer view for evenings and low light.</p></div><Switch checked={dark} onCheckedChange={onThemeChange} aria-label="Dark appearance" /></div><div className="flex items-center justify-between gap-5 py-4 last:pb-0"><div><p className="text-sm font-medium">Default library view</p><p className="mt-1 text-xs text-muted-foreground">Choose how your saved links appear.</p></div><select defaultValue="Grid" className="h-9 rounded-lg border border-border bg-background px-3 text-xs outline-none"><option>Grid</option><option>List</option></select></div><TimezoneSetting initial={profile.timezone} /></CardContent></Card>
      <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader><div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><ShieldCheck className="size-4" /></div><CardTitle className="text-base">Privacy & data</CardTitle><CardDescription>Your saved links and notes belong to you.</CardDescription></CardHeader><CardContent><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-medium">Export your data</p><p className="mt-1 text-xs text-muted-foreground">Download a copy of your saved links, tags, and notes.</p></div><Button type="button" variant="outline" onClick={onExport} className="rounded-lg"><ArrowDownToLine data-icon="inline-start" />Export library</Button></div><div className="mt-5 border-t border-border/70 pt-4"><p className="text-xs leading-relaxed text-muted-foreground">This prototype keeps your changes in the current session only. Nothing is uploaded or shared with a server.</p></div></CardContent></Card>
      <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardContent className="flex items-center gap-3 p-4"><span className="flex size-9 items-center justify-center rounded-xl bg-muted text-muted-foreground"><HelpCircle className="size-4" /></span><div className="flex-1"><p className="text-sm font-medium">Need a hand?</p><p className="mt-0.5 text-xs text-muted-foreground">We&apos;re always happy to help you get organized.</p></div><Button type="button" variant="ghost" size="sm" className="rounded-lg">Get help<ArrowUpRight data-icon="inline-end" /></Button></CardContent></Card>
    </div>
  </div>
}
