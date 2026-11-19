"use client"

import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react"
import Link from "next/link"
import { ArrowDownToLine, ArrowRight, Bell, Copy, Plus, Puzzle, Settings2, ShieldCheck, Trash2, UserRound } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import type { ProfileEntryInput } from "@/lib/profile-entries"
import { InvitesCard } from "@/components/link-vault/invites-card"
import { PROFILE_CATEGORIES, type InviteSummary, type ProfileEntry } from "@/lib/types"
import { signOut } from "@/app/login/actions"
import type { CurrentProfile } from "@/lib/profile-display"
import { timeZoneOptions } from "@/lib/timezone"
import { saveDisplayName, saveEmailReminders, saveTimezone } from "@/app/settings/actions"
import { setDefaultLibraryLayout, useDefaultLibraryLayout } from "@/lib/preferences"
import { DISPLAY_NAME_MAX } from "@/lib/display-name"

function SectionHeading({ eyebrow, title, description, trailing }: { eyebrow: string; title: string; description: string; trailing?: React.ReactNode }) {
  return <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="mb-2 text-xs font-medium text-indigo-600 dark:text-indigo-300">{eyebrow}</div><h1 className="text-3xl font-semibold tracking-[-0.045em] sm:text-[34px]">{title}</h1><p className="mt-2 text-sm text-muted-foreground">{description}</p></div>{trailing}</div>
}

function AnswerEditor({ open, onOpenChange, initialAnswer, onSave }: { open: boolean; onOpenChange: (open: boolean) => void; initialAnswer?: ProfileEntry; onSave: (input: ProfileEntryInput, id: string | null) => Promise<string | null> }) {
  const [label, setLabel] = useState(initialAnswer?.label ?? "")
  const [category, setCategory] = useState(initialAnswer?.category ?? "Bio")
  const [text, setText] = useState(initialAnswer?.body ?? "")
  const [error, setError] = useState("")
  const [pending, startTransition] = useTransition()
  const close = (value: boolean) => { if (!value) setError(""); onOpenChange(value) }
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!label.trim() || !text.trim()) { setError("Add a title and your response before saving."); return }
    startTransition(async () => {
      const failure = await onSave({ label, body: text, category }, initialAnswer?.id ?? null)
      if (failure) setError(failure)
      else close(false)
    })
  }
  return <Dialog open={open} onOpenChange={close}><DialogContent className="sm:max-w-[520px]"><form onSubmit={submit} className="flex flex-col gap-4"><DialogHeader><DialogTitle>{initialAnswer ? "Edit profile answer" : "Add a profile answer"}</DialogTitle><DialogDescription>Keep reusable details here for applications, introductions, and bios.</DialogDescription></DialogHeader><label className="flex flex-col gap-2 text-xs font-medium">Answer title<Input autoFocus value={label} onChange={(event) => setLabel(event.target.value)} maxLength={200} placeholder="e.g. Research interests" /></label><label className="flex flex-col gap-2 text-xs font-medium">Category<select value={category} onChange={(event) => setCategory(event.target.value)} className="h-9 rounded-lg border border-input bg-background px-3 text-sm font-normal outline-none focus:border-indigo-400">{PROFILE_CATEGORIES.map((option) => <option key={option}>{option}</option>)}{category && !(PROFILE_CATEGORIES as readonly string[]).includes(category) && <option>{category}</option>}</select></label><label className="flex flex-col gap-2 text-xs font-medium">Your answer<Textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={20000} rows={6} placeholder="Write an answer you might want to reuse..." className="resize-y" /></label>{error && <p role="alert" className="text-xs text-rose-600">{error}</p>}<DialogFooter className="mt-1"><Button type="button" variant="outline" onClick={() => close(false)}>Cancel</Button><Button type="submit" disabled={pending} className="bg-indigo-600 text-white hover:bg-indigo-700">{pending ? "Saving…" : "Save answer"}</Button></DialogFooter></form></DialogContent></Dialog>
}

export function ProfileAnswersView({ profile, answers, onSaveAnswer, onDeleteAnswer, onCopy, onEditProfile }: { profile: CurrentProfile; onEditProfile: () => void; answers: ProfileEntry[]; onSaveAnswer: (input: ProfileEntryInput, id: string | null) => Promise<string | null>; onDeleteAnswer: (id: string) => Promise<boolean>; onCopy: (value: string) => void }) {
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<ProfileEntry>()
  const [deleting, setDeleting] = useState<ProfileEntry>()
  const [pending, startTransition] = useTransition()
  const startEdit = (answer?: ProfileEntry) => { setEditing(answer); setEditorOpen(true) }
  const confirmDelete = () => startTransition(async () => { if (deleting && await onDeleteAnswer(deleting.id)) setDeleting(undefined) })
  return <div className="mx-auto w-full max-w-[1440px] px-5 pb-10 pt-8 sm:px-8 lg:px-10">
    <SectionHeading eyebrow="YOUR WORDS, READY WHEN YOU ARE" title="Profile & answers" description="A small collection of the details you reach for most." trailing={<span className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs text-muted-foreground"><span className="size-2 rounded-full bg-emerald-500" />Only visible to you</span>} />
    <div className="grid gap-7 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section><div className="mb-4 flex items-center justify-between"><div><h2 className="text-sm font-semibold">Saved profile answers</h2><p className="mt-1 text-xs text-muted-foreground">Reusable snippets for your next application. Copy one when you need it.</p></div><Button type="button" size="sm" onClick={() => startEdit()} className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"><Plus data-icon="inline-start" />Add answer</Button></div><div className="flex flex-col gap-3">{answers.map((answer) => <Card key={answer.id} className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader className="flex-row items-start justify-between gap-3 pb-2"><div className="min-w-0">{answer.category && <Badge variant="secondary" className="mb-2 rounded-md bg-indigo-50 text-[10px] font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200">{answer.category}</Badge>}<CardTitle className="text-sm">{answer.label}</CardTitle></div><div className="flex shrink-0 items-center gap-1"><Button type="button" size="sm" variant="outline" onClick={() => onCopy(answer.body)} className="rounded-lg"><Copy data-icon="inline-start" />Copy</Button><Button type="button" size="sm" variant="ghost" onClick={() => startEdit(answer)} className="rounded-lg">Edit</Button><Button type="button" size="icon-sm" variant="ghost" aria-label={`Delete ${answer.label}`} onClick={() => setDeleting(answer)} className="text-muted-foreground hover:text-rose-600"><Trash2 /></Button></div></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{answer.body}</p></CardContent></Card>)}{answers.length === 0 && <div className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">No saved answers yet. Add one you often find yourself writing.</div>}</div></section>
      <aside className="flex flex-col gap-5">
        <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader><div className="mb-1 flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><UserRound className="size-4" /></div><CardTitle className="text-base">Your profile</CardTitle><CardDescription>A little context about you.</CardDescription></CardHeader><CardContent className="flex flex-col gap-4"><div><p className="text-xs text-muted-foreground">Name</p><p className="mt-1 text-sm font-medium">{profile.displayName?.trim() || "Not set"}</p></div><div><p className="text-xs text-muted-foreground">Email</p><p className="mt-1 text-sm font-medium">{profile.email}</p></div><Button type="button" variant="outline" size="sm" onClick={onEditProfile} className="mt-1 rounded-lg">Edit profile</Button></CardContent></Card>
      </aside>
    </div>
    <AnswerEditor key={editing?.id ?? "new"} open={editorOpen} onOpenChange={setEditorOpen} initialAnswer={editing} onSave={onSaveAnswer} />
    <Dialog open={Boolean(deleting)} onOpenChange={(open) => { if (!open) setDeleting(undefined) }}><DialogContent className="sm:max-w-[420px]"><DialogHeader><DialogTitle>Delete this answer?</DialogTitle><DialogDescription>This permanently removes “{deleting?.label}”. This cannot be undone.</DialogDescription></DialogHeader><DialogFooter><Button type="button" variant="outline" onClick={() => setDeleting(undefined)}>Keep it</Button><Button type="button" variant="destructive" disabled={pending} onClick={confirmDelete}>{pending ? "Deleting…" : "Delete"}</Button></DialogFooter></DialogContent></Dialog>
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

// Turns reminder emails on or off (profiles.email_reminders). Saves on change.
function EmailRemindersSetting({ initial }: { initial: boolean }) {
  const [enabled, setEnabled] = useState(initial)
  const [error, setError] = useState("")
  const [pending, startTransition] = useTransition()
  const change = (value: boolean) => {
    setEnabled(value)
    setError("")
    startTransition(async () => {
      const result = await saveEmailReminders(value)
      if (result.ok) setEnabled(result.emailReminders)
      else { setEnabled(!value); setError(result.error) }
    })
  }
  return <div className="flex items-center justify-between gap-5"><div><p className="text-sm font-medium">Email me my review reminders</p><p className="mt-1 text-xs text-muted-foreground">When off, reminders still show in Review later, but no email is sent.</p>{error && <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}</div><Switch checked={enabled} disabled={pending} onCheckedChange={change} aria-label="Email me my review reminders" /></div>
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

export function SettingsView({ profile, dark, onThemeChange, focusDisplayName = false, onDisplayNameFocused, invites, onInvitesChange, onCopy }: { profile: CurrentProfile; focusDisplayName?: boolean; onDisplayNameFocused?: () => void; invites: InviteSummary[]; onInvitesChange: (invites: InviteSummary[]) => void; onCopy: (value: string) => void; dark: boolean; onThemeChange: (enabled: boolean) => void }) {
  const defaultLayout = useDefaultLibraryLayout()
  return <div className="mx-auto w-full max-w-[1120px] px-5 pb-10 pt-8 sm:px-8 lg:px-10">
    <SectionHeading eyebrow="MAKE IT FEEL LIKE YOURS" title="Settings" description="A few thoughtful choices for how Link Vault works for you." />
    <div className="flex flex-col gap-5">
      <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader><div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><UserRound className="size-4" /></div><CardTitle className="text-base">Account</CardTitle><CardDescription>Your basic account details.</CardDescription></CardHeader><CardContent className="grid gap-5 sm:grid-cols-2"><DisplayNameSetting initial={profile.displayName} focus={focusDisplayName} onFocused={onDisplayNameFocused} /><div><p className="text-xs text-muted-foreground">Email address</p><p className="mt-1.5 text-sm font-medium">{profile.email}</p></div><form action={signOut}><Button type="submit" variant="outline" className="rounded-lg">Sign out</Button></form></CardContent></Card>
      <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader><div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Bell className="size-4" /></div><CardTitle className="text-base">Notifications</CardTitle><CardDescription>Choose what you&apos;d like a gentle nudge about.</CardDescription></CardHeader><CardContent><EmailRemindersSetting initial={profile.emailReminders} /></CardContent></Card>
      <InvitesCard invites={invites} onChange={onInvitesChange} onCopy={onCopy} />
      <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader><div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Settings2 className="size-4" /></div><CardTitle className="text-base">Preferences</CardTitle><CardDescription>Make your workspace a little more comfortable.</CardDescription></CardHeader><CardContent className="divide-y divide-border/70"><div className="flex items-center justify-between gap-5 py-4 first:pt-0"><div><p className="text-sm font-medium">Dark appearance</p><p className="mt-1 text-xs text-muted-foreground">A softer view for evenings and low light.</p></div><Switch checked={dark} onCheckedChange={onThemeChange} aria-label="Dark appearance" /></div><div className="flex items-center justify-between gap-5 py-4 last:pb-0"><div><p className="text-sm font-medium">Default library view</p><p className="mt-1 text-xs text-muted-foreground">Choose how your saved links appear. Remembered in this browser.</p></div><select aria-label="Default library view" value={defaultLayout} onChange={(event) => setDefaultLibraryLayout(event.target.value === "list" ? "list" : "grid")} className="h-9 rounded-lg border border-border bg-background px-3 text-xs outline-none"><option value="grid">Grid</option><option value="list">List</option></select></div><TimezoneSetting initial={profile.timezone} /></CardContent></Card>
      <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader><div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Puzzle className="size-4" /></div><CardTitle className="text-base">Browser extension</CardTitle><CardDescription>Save the page you are on with one click, in Chrome or Edge.</CardDescription></CardHeader><CardContent><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-xs leading-relaxed text-muted-foreground">Download it with step-by-step install and update instructions, or use a bookmark instead.</p><Link href="/extension" className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-sm font-medium transition hover:bg-muted">Get the extension<ArrowRight className="size-4" /></Link></div></CardContent></Card>
      <Card className="border-border/75 shadow-sm shadow-slate-900/[0.02]"><CardHeader><div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><ShieldCheck className="size-4" /></div><CardTitle className="text-base">Privacy & data</CardTitle><CardDescription>Your saved links and notes belong to you.</CardDescription></CardHeader><CardContent><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-medium">Export your data</p><p className="mt-1 text-xs text-muted-foreground">Download a copy of your saved links, tags, and notes.</p></div><a href="/api/export" download className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-sm font-medium transition hover:bg-muted"><ArrowDownToLine className="size-4" />Export library (CSV)</a></div><div className="mt-5 border-t border-border/70 pt-4"><p className="text-xs leading-relaxed text-muted-foreground">Your links, notes and tags are stored in your Link Vault account. Only you can see them, unless you choose to share a link.</p></div></CardContent></Card>
    </div>
  </div>
}
