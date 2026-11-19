// The extension popup: sign in, save the current page, browse saved links.
// Based on the original v0 popup design, with real data.
import { useEffect, useMemo, useState, type FormEvent } from "react"
import type { Session } from "@supabase/supabase-js"
import { Bell, BookOpen, Check, ChevronDown, ExternalLink, Globe2, Library, LockKeyhole, LogOut, Moon, Plus, Search, Sun, Tag, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ItemImage } from "@/components/link-vault/item-image"
import type { ItemInput } from "@/lib/items/schema"
import { extractMetadata, type PageMetadata } from "@/lib/metadata/extract"
import { ITEM_TYPES, ITEM_TYPE_LABELS, hasCitation, type Item, type ItemType } from "@/lib/types"
import { displayHost, parseHttpUrl } from "@/lib/url/normalize"
import { appLink, listItems, lookup, saveItem, SignedOutError } from "./api"
import { supabase } from "./auth"
import { readCurrentPage, type CurrentPage } from "./page"
import logoUrl from "../../public/icon.svg"

function Brand() {
  return <div className="flex items-center gap-2.5">{/* eslint-disable-next-line @next/next/no-img-element -- the popup is not a Next.js page */}
    <img src={logoUrl} alt="" width={32} height={32} className="size-8 shadow-sm shadow-indigo-600/20 rounded-[10px]" /><span className="text-[14px] font-semibold tracking-[-0.04em]">link vault</span></div>
}

function SignIn() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setPending(true)
    setError("")
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setPending(false)
    if (signInError) setError(signInError.code === "invalid_credentials" ? "Email or password is incorrect." : "Could not sign in. Try again in a moment.")
  }
  return <div className="flex flex-1 flex-col items-center justify-center px-7 py-6">
    <div className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><LockKeyhole className="size-5" /></div>
    <h1 className="text-[18px] font-semibold tracking-[-0.04em]">Your links, together.</h1><p className="mt-1.5 text-center text-[12px] leading-relaxed text-muted-foreground">Sign in with your Link Vault account to save this page.</p>
    <form className="mt-6 flex w-full flex-col gap-3" onSubmit={submit}><label className="flex flex-col gap-1.5 text-[11px] font-medium">Email<Input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className="h-10 rounded-xl text-xs" /></label><label className="flex flex-col gap-1.5 text-[11px] font-medium">Password<Input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" className="h-10 rounded-xl text-xs" /></label>{error && <p role="alert" className="text-[11px] text-rose-600">{error}</p>}<Button type="submit" disabled={pending} className="mt-1 h-10 rounded-xl bg-indigo-600 text-xs text-white hover:bg-indigo-700">{pending ? "Signing in…" : "Sign in"}</Button></form>
    <p className="mt-4 text-center text-[11px] text-muted-foreground">Link Vault is invite-only. Ask a friend for an invite link.</p>
  </div>
}

type SaveState = { phase: "loading" } | { phase: "unsupported" } | { phase: "ready"; page: CurrentPage; metadata: PageMetadata | null; existing: { id: string; title: string } | null } | { phase: "saved"; item: Item }

function SaveTab({ onSignedOut, onSaved }: { onSignedOut: () => void; onSaved: () => void }) {
  const [state, setState] = useState<SaveState>({ phase: "loading" })
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [type, setType] = useState<ItemType>("article")
  const [tag, setTag] = useState("")
  const [tags, setTags] = useState<string[]>([])
  const [note, setNote] = useState("")
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)
  const [remind, setRemind] = useState(false)
  const [reminderDate, setReminderDate] = useState("")
  const [reminderTime, setReminderTime] = useState("09:00")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const page = await readCurrentPage()
      if (!page || !parseHttpUrl(page.url)) { if (!cancelled) setState({ phase: "unsupported" }); return }
      const metadata = page.source ? extractMetadata(page.source, page.url) : null
      let existing: { id: string; title: string } | null = null
      try {
        existing = await lookup(page.url)
      } catch (lookupError) {
        if (lookupError instanceof SignedOutError) { onSignedOut(); return }
      }
      if (cancelled) return
      setTitle(metadata?.title ?? page.tabTitle)
      setDescription(metadata?.description ?? "")
      setType(metadata?.type ?? "article")
      setState({ phase: "ready", page, metadata, existing })
    })()
    return () => { cancelled = true }
  }, [onSignedOut])

  const addTag = () => {
    const value = tag.trim().replace(/^#/, "")
    if (value && !tags.some((entry) => entry.toLowerCase() === value.toLowerCase()) && tags.length < 20) setTags((items) => [...items, value.slice(0, 50)])
    setTag("")
  }

  const save = async () => {
    if (state.phase !== "ready") return
    const { page, metadata } = state
    const citation = hasCitation(type)
    const input: ItemInput = {
      url: page.url,
      title,
      description,
      imageUrl: metadata?.imageUrl ?? null,
      siteName: metadata?.siteName ?? displayHost(page.url),
      type,
      organization: null,
      note,
      favorite: false,
      tags,
      authors: citation ? metadata?.authors ?? [] : [],
      publishedOn: citation ? metadata?.publishedOn ?? null : null,
      publisher: citation ? metadata?.publisher ?? null : null,
      doi: citation ? metadata?.doi ?? null : null,
    }
    setSaving(true)
    setError("")
    try {
      if (remind && !reminderDate) { setError("Pick a date for the reminder, or turn it off."); return }
      const result = await saveItem(input, remind ? { date: reminderDate, time: reminderTime } : null)
      if (result.ok) { setState({ phase: "saved", item: result.item }); setNotice(result.reminderError ? `Saved, but the reminder was not: ${result.reminderError}` : ""); onSaved() }
      else if (result.duplicate) setState({ ...state, existing: result.duplicate })
      else setError(result.error)
    } catch (saveError) {
      if (saveError instanceof SignedOutError) onSignedOut()
      else setError("Could not reach Link Vault. Check your connection and try again.")
    } finally {
      setSaving(false)
    }
  }

  if (state.phase === "loading") return <div className="flex flex-1 items-center justify-center text-[11px] text-muted-foreground">Reading this page…</div>
  if (state.phase === "unsupported") return <div className="flex flex-1 flex-col items-center justify-center px-8 text-center"><Globe2 className="mb-2 size-5 text-muted-foreground/60" /><p className="text-[12px] font-medium">This page can&apos;t be saved</p><p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">Only web pages (http or https) can be saved. Open a web page and try again.</p></div>
  if (state.phase === "saved") return <div className="flex flex-1 flex-col items-center justify-center px-5 text-center"><span className="mb-4 flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300"><Check className="size-5" /></span><h2 className="text-[16px] font-semibold tracking-[-0.03em]">Saved to your vault</h2><p className="mt-1.5 max-w-[240px] text-[11px] leading-relaxed text-muted-foreground">You can find this page anytime in your Link Vault library.</p>{notice && <p role="alert" className="mt-2 max-w-[260px] text-[10px] text-amber-700 dark:text-amber-300">{notice}</p>}<a href={appLink(state.item.id)} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">Open in app<ExternalLink className="size-3" /></a></div>

  const { page, metadata, existing } = state
  return <div className="flex min-h-0 flex-1 flex-col">
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3.5">
      {existing && <div role="status" className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"><Check className="size-3.5" />Already saved</div>}
      <div className="flex gap-3 rounded-xl border border-border/80 bg-card p-2.5"><div className="relative h-[70px] w-[88px] shrink-0 overflow-hidden rounded-lg bg-muted"><ItemImage src={metadata?.imageUrl} title={title || page.tabTitle} url={page.url} letterClassName="text-2xl" /></div><div className="min-w-0 flex-1 py-0.5"><div className="flex items-center gap-1.5 text-[10px] text-muted-foreground"><Globe2 className="size-3" /><span className="truncate">{metadata?.siteName ?? displayHost(page.url)}</span></div><Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={500} aria-label="Page title" readOnly={Boolean(existing)} className="mt-1 h-auto border-0 bg-transparent p-0 text-[12px] font-semibold leading-[1.35] shadow-none focus-visible:ring-0" /><Textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={5000} aria-label="Page description" readOnly={Boolean(existing)} className="mt-1 min-h-0 resize-none border-0 bg-transparent p-0 text-[10px] leading-[1.45] text-muted-foreground shadow-none focus-visible:ring-0" rows={2} /></div></div>
      {!existing && <>
        <div className="mt-3.5 grid grid-cols-[92px_1fr] items-center gap-3"><label htmlFor="link-type" className="text-[11px] font-medium text-muted-foreground">Save as</label><div className="relative"><select id="link-type" value={type} onChange={(event) => setType(event.target.value as ItemType)} className="h-9 w-full appearance-none rounded-lg border border-input bg-background px-2.5 pr-8 text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-ring">{ITEM_TYPES.map((item) => <option key={item} value={item}>{ITEM_TYPE_LABELS[item]}</option>)}</select><ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" /></div></div>
        <div className="mt-3 grid grid-cols-[92px_1fr] items-start gap-3"><label htmlFor="tag-input" className="pt-2 text-[11px] font-medium text-muted-foreground">Tags</label><div className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-background px-2 py-1.5 focus-within:ring-2 focus-within:ring-ring">{tags.map((item) => <Badge key={item} variant="secondary" className="h-5 gap-1 rounded-md px-1.5 text-[9px] font-medium">{item}<button type="button" aria-label={`Remove ${item} tag`} onClick={() => setTags((value) => value.filter((tagName) => tagName !== item))}><X className="size-2.5" /></button></Badge>)}<input id="tag-input" value={tag} onChange={(event) => setTag(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === ",") { event.preventDefault(); addTag() } }} onBlur={addTag} placeholder={tags.length ? "Add tag..." : "Add a tag..."} className="min-w-0 flex-1 bg-transparent px-0.5 text-[10px] outline-none placeholder:text-muted-foreground" /></div></div>
        <div className="mt-3 grid grid-cols-[92px_1fr] items-start gap-3"><label htmlFor="note" className="pt-2 text-[11px] font-medium text-muted-foreground">Note <span className="font-normal">(optional)</span></label><Textarea id="note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={20000} placeholder="Add a thought to remember..." rows={2} className="min-h-[54px] resize-none rounded-lg px-2.5 py-2 text-[10px] leading-relaxed placeholder:text-muted-foreground/80" /></div>
        <div className="mt-3.5 border-t border-border/70 pt-3"><button type="button" role="switch" aria-checked={remind} onClick={() => setRemind(!remind)} className="flex w-full items-center justify-between"><span className="flex items-center gap-2 text-[11px] font-medium"><Bell className="size-3.5 text-muted-foreground" />Remind me to review</span><span className={`relative h-[18px] w-8 rounded-full transition-colors ${remind ? "bg-indigo-600" : "bg-muted-foreground/30"}`}><span className={`absolute top-[3px] size-3 rounded-full bg-white transition-transform ${remind ? "translate-x-[17px]" : "translate-x-[3px]"}`} /></span></button>{remind && <><div className="mt-2.5 grid grid-cols-2 gap-2"><label className="sr-only" htmlFor="reminder-date">Reminder date</label><Input id="reminder-date" type="date" value={reminderDate} onChange={(event) => setReminderDate(event.target.value)} className="h-8 rounded-lg px-2 text-[10px]" /><label className="sr-only" htmlFor="reminder-time">Reminder time</label><Input id="reminder-time" type="time" value={reminderTime} onChange={(event) => setReminderTime(event.target.value)} className="h-8 rounded-lg px-2 text-[10px]" /></div><p className="mt-1.5 text-[9px] text-muted-foreground">In the timezone set in your Link Vault settings. Sent by email.</p></>}</div>
        {error && <p role="alert" className="mt-3 text-[11px] text-rose-600">{error}</p>}
      </>}
    </div>
    <div className="shrink-0 border-t border-border/70 bg-background px-4 py-3">{existing ? <a href={appLink(existing.id)} target="_blank" rel="noopener noreferrer" className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-[12px] font-semibold text-white shadow-sm shadow-indigo-600/15 transition hover:bg-indigo-700">Open in app<ExternalLink className="size-3.5" /></a> : <Button type="button" onClick={() => void save()} disabled={saving || !title.trim()} className="h-10 w-full rounded-xl bg-indigo-600 text-[12px] font-semibold text-white shadow-sm shadow-indigo-600/15 hover:bg-indigo-700"><Plus data-icon="inline-start" />{saving ? "Saving…" : "Save to Link Vault"}</Button>}<p className="mt-2 text-center text-[9px] text-muted-foreground">Saved privately to your personal library</p></div>
  </div>
}

const LIBRARY_FILTERS: ("all" | ItemType)[] = ["all", "article", "paper", "opportunity", "book", "tool"]

function LibraryTab({ items, onSave }: { items: Item[] | null; onSave: () => void }) {
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<"all" | ItemType>("all")
  const [hovered, setHovered] = useState<Item | null>(null)
  const shown = useMemo(() => {
    const term = query.trim().toLowerCase()
    return (items ?? []).filter((item) => (filter === "all" || item.type === filter) && (!term || [item.title, item.siteName ?? "", displayHost(item.url), ...item.tags].join(" ").toLowerCase().includes(term)))
  }, [items, filter, query])
  return <div className="flex min-h-0 flex-1 flex-col">
    <div className="shrink-0 px-4 pb-3 pt-3.5"><div className="relative"><Search className="absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your links..." aria-label="Search your links" className="h-9 rounded-xl bg-muted/40 pl-9 text-[11px] placeholder:text-muted-foreground/80" /></div><div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">{LIBRARY_FILTERS.map((item) => <button key={item} type="button" onClick={() => setFilter(item)} aria-pressed={filter === item} className={`shrink-0 rounded-full border px-2.5 py-1 text-[9px] font-medium transition ${filter === item ? "border-indigo-600 bg-indigo-600 text-white" : "border-border bg-background text-muted-foreground hover:bg-muted"}`}>{item === "all" ? "All" : ITEM_TYPE_LABELS[item]}</button>)}</div></div>
    <div className="relative min-h-0 flex-1 overflow-y-auto px-2.5 pb-2" onMouseLeave={() => setHovered(null)}>{items === null ? <p className="py-10 text-center text-[11px] text-muted-foreground">Loading your links…</p> : items.length === 0 ? <div className="flex h-full flex-col items-center justify-center px-8 text-center"><span className="mb-3 flex size-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300"><BookOpen className="size-5" /></span><h2 className="text-[13px] font-semibold">Your library is a blank page.</h2><p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">Save a link from any page and it&apos;ll be waiting here.</p><Button variant="outline" onClick={onSave} className="mt-4 h-8 rounded-lg px-3 text-[10px]">Save this page</Button></div> : shown.length ? shown.slice(0, 50).map((item) => <a key={item.id} href={item.url} target="_blank" rel="noopener noreferrer" onMouseEnter={() => setHovered(item)} onFocus={() => setHovered(item)} className="group flex items-center gap-2.5 rounded-xl px-2 py-2 transition hover:bg-muted/70 focus-visible:bg-muted/70"><span className="size-10 shrink-0 overflow-hidden rounded-lg"><ItemImage src={item.imageUrl} title={item.title} url={item.url} letterClassName="text-base" /></span><span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-medium leading-4">{item.title}</span><span className="mt-0.5 flex items-center gap-1.5 text-[9px] text-muted-foreground"><span className="truncate">{item.siteName || displayHost(item.url)}</span><span aria-hidden="true">·</span><span>{ITEM_TYPE_LABELS[item.type]}</span></span></span><ExternalLink className="size-3 shrink-0 text-muted-foreground opacity-0 transition group-hover:opacity-100" /></a>) : <div className="flex flex-1 flex-col items-center justify-center px-8 py-10 text-center"><Search className="mb-2 size-5 text-muted-foreground/60" /><p className="text-[11px] font-medium">No links found</p><p className="mt-1 text-[10px] text-muted-foreground">Try another search or type.</p></div>}{hovered && <div className="pointer-events-none absolute bottom-2 left-3 right-3 rounded-xl border border-border/80 bg-popover p-3 shadow-xl"><p className="line-clamp-2 text-[11px] font-semibold leading-4">{hovered.title}</p>{hovered.description && <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-muted-foreground">{hovered.description}</p>}{hovered.tags.length > 0 && <p className="mt-2 flex items-center gap-1 text-[9px] font-medium text-indigo-600 dark:text-indigo-300"><Tag className="size-3" />{hovered.tags.slice(0, 3).join(" · ")}</p>}</div>}</div>
    <footer className="flex h-10 shrink-0 items-center justify-end border-t border-border/70 px-4"><a href={appLink()} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-300">Open Link Vault<ExternalLink className="size-3" /></a></footer>
  </div>
}

export function Popup() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [tab, setTab] = useState<"save" | "library">("save")
  const [dark, setDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches)
  const [items, setItems] = useState<Item[] | null>(null)

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => { document.documentElement.classList.toggle("dark", dark) }, [dark])

  const signedOut = useMemo(() => () => { void supabase.auth.signOut({ scope: "local" }); setSession(null) }, [])
  const loadLibrary = async () => {
    try {
      setItems(await listItems())
    } catch (error) {
      if (error instanceof SignedOutError) signedOut()
      else setItems([])
    }
  }
  const openLibrary = () => { setTab("library"); if (items === null) void loadLibrary() }

  return <main className="flex h-[560px] w-[380px] flex-col overflow-hidden bg-background text-foreground">
    <header className="flex h-[58px] shrink-0 items-center justify-between border-b border-border/70 px-4">
      <Brand />
      <div className="flex items-center gap-0.5"><Button variant="ghost" size="icon" onClick={() => setDark(!dark)} className="size-8 rounded-lg text-muted-foreground" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>{dark ? <Sun className="size-4" /> : <Moon className="size-4" />}</Button>{session && <Button variant="ghost" size="icon" onClick={signedOut} className="size-8 rounded-lg text-muted-foreground" aria-label="Sign out" title="Sign out"><LogOut className="size-4" /></Button>}<Button variant="ghost" size="icon" onClick={() => window.close()} className="size-8 rounded-lg text-muted-foreground" aria-label="Close popup"><X className="size-4" /></Button></div>
    </header>
    {session === undefined ? <div className="flex flex-1 items-center justify-center text-[11px] text-muted-foreground">Loading…</div> : session === null ? <SignIn /> : <>
      <nav className="flex h-[46px] shrink-0 gap-5 border-b border-border/70 px-5" aria-label="Popup tabs"><button type="button" onClick={() => setTab("save")} className={`relative flex items-center gap-1.5 text-[12px] font-medium transition ${tab === "save" ? "text-indigo-600 dark:text-indigo-300" : "text-muted-foreground hover:text-foreground"}`} aria-current={tab === "save" ? "page" : undefined}><Plus className="size-3.5" />Save{tab === "save" && <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-indigo-600" />}</button><button type="button" onClick={openLibrary} className={`relative flex items-center gap-1.5 text-[12px] font-medium transition ${tab === "library" ? "text-indigo-600 dark:text-indigo-300" : "text-muted-foreground hover:text-foreground"}`} aria-current={tab === "library" ? "page" : undefined}><Library className="size-3.5" />Library{items && <span className="ml-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground">{items.length}</span>}{tab === "library" && <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-indigo-600" />}</button></nav>
      {/* The Save tab stays mounted so switching tabs does not lose what was typed. */}
      <div className={tab === "save" ? "flex min-h-0 flex-1 flex-col" : "hidden"}><SaveTab onSignedOut={signedOut} onSaved={() => setItems(null)} /></div>
      {tab === "library" && <LibraryTab items={items} onSave={() => setTab("save")} />}
    </>}
  </main>
}
