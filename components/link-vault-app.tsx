"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Bell, CalendarDays, Command, FileText, Library, Moon, Plus, Search, Settings, Share2, Sparkles, Sun, UserRound, Users } from "lucide-react"
import { BrandMark } from "@/components/brand-mark"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { deleteProfileEntry, saveProfileEntry } from "@/app/profile/actions"
import type { ProfileEntryInput } from "@/lib/profile-entries"
import { acceptShare, declineShare } from "@/app/shares/actions"
import { addChecklistEntry, removeChecklistEntry, setChecklistEntryDone, startApplication, updateApplication, type ApplicationResult } from "@/app/applications/actions"
import { deleteItem, setFavorite, setNotApplying, setReminder, updateItem } from "@/app/items/actions"
import type { ItemInput } from "@/lib/items/schema"
import { isActiveStatus, type Application, type InviteSummary, type Item, type ProfileEntry, type Share } from "@/lib/types"
import { normalizeUrl } from "@/lib/url/normalize"
import { LibraryView } from "@/components/link-vault/library-view"
import { ApplicationDetail, ApplicationsView, OpportunitiesView, StartDialog, type ApplicationEdit, type StartInput } from "@/components/link-vault/opportunities-view"
import { ItemFormDialog, LinkDetailView, type ReminderDraft } from "@/components/link-vault/link-actions"
import type { ItemPrefill } from "@/lib/items/prefill"
import { ShareLinkDialog, SharedInboxView } from "@/components/link-vault/sharing"
import { ProfileAnswersView, SettingsView } from "@/components/link-vault/secondary-views"
import { initials, shownName, workspaceLabel, type CurrentProfile } from "@/lib/profile-display"

type View = "library" | "review" | "favorites" | "opportunities" | "applications" | "shared" | "profile" | "settings"
type NavItem = { id: View; label: string; icon: typeof Library }
const libraryNavigation: NavItem[] = [
  { id: "library", label: "All links", icon: Library },
  { id: "review", label: "Review later", icon: Bell },
  { id: "favorites", label: "Favorites", icon: Sparkles },
]
const applicationNavigation: NavItem[] = [
  { id: "opportunities", label: "Opportunities", icon: CalendarDays },
  { id: "applications", label: "My applications", icon: FileText },
]

function Sidebar({ profile, activeView, onNavigate, pendingShares, reviewCount, opportunityCount, activeApplicationCount }: { profile: CurrentProfile; activeView: View; onNavigate: (view: View) => void; pendingShares: number; reviewCount: number; opportunityCount: number; activeApplicationCount: number }) {
  return <aside className="hidden w-[246px] shrink-0 flex-col border-r border-border/70 bg-card/60 px-4 py-5 md:flex">
    <Link href="/" className="mb-8 flex items-center gap-3 px-2" aria-label="Link Vault home"><BrandMark size={36} className="rounded-xl shadow-sm shadow-indigo-600/20" /><span><span className="block text-[15px] font-semibold tracking-[-0.03em]">link vault</span><span className="block text-[10px] text-muted-foreground">your corner of the internet</span></span></Link>
    <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/85">Library</div>
    <nav aria-label="Library navigation" className="flex flex-col gap-1">
      {libraryNavigation.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" onClick={() => onNavigate(item.id)} aria-current={activeView === item.id ? "page" : undefined} className={`group flex h-10 items-center gap-3 rounded-lg px-3 text-left text-[13px] font-medium transition ${activeView === item.id ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}><Icon className={`size-[17px] ${activeView === item.id ? "text-indigo-600 dark:text-indigo-300" : "text-muted-foreground group-hover:text-foreground"}`} />{item.label}{item.id === "review" && <span className="ml-auto text-[11px] text-muted-foreground">{reviewCount}</span>}</button> })}
    </nav>
    <div className="mb-2 mt-5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/85">Applications</div>
    <nav aria-label="Application navigation" className="flex flex-col gap-1">
      {applicationNavigation.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" onClick={() => onNavigate(item.id)} aria-current={activeView === item.id ? "page" : undefined} className={`group flex h-10 items-center gap-3 rounded-lg px-3 text-left text-[13px] font-medium transition ${activeView === item.id ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}><Icon className="size-[17px]" />{item.label}{item.id === "opportunities" && opportunityCount > 0 && <span className="ml-auto text-[11px] text-muted-foreground">{opportunityCount}</span>}{item.id === "applications" && <span className="ml-auto text-[11px] text-muted-foreground">{activeApplicationCount}</span>}</button> })}
    </nav>
    <button type="button" onClick={() => onNavigate("shared")} aria-current={activeView === "shared" ? "page" : undefined} className={`mt-5 flex h-10 items-center gap-3 rounded-lg px-3 text-left text-[13px] font-medium transition ${activeView === "shared" ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}><Users className="size-[17px]" />Shared with me{pendingShares > 0 && <span className="ml-auto flex size-5 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-900 dark:text-indigo-100">{pendingShares}</span>}</button>
    <Separator className="my-5" />
    <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground/85">Your space</div>
    <nav aria-label="Personal navigation" className="flex flex-col gap-1">
      <button type="button" onClick={() => onNavigate("profile")} aria-current={activeView === "profile" ? "page" : undefined} className={`group flex h-10 items-center gap-3 rounded-lg px-3 text-left text-[13px] font-medium transition ${activeView === "profile" ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}><UserRound className="size-[17px]" />Profile & answers</button>
      <button type="button" onClick={() => onNavigate("settings")} aria-current={activeView === "settings" ? "page" : undefined} className={`group flex h-10 items-center gap-3 rounded-lg px-3 text-left text-[13px] font-medium transition ${activeView === "settings" ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200" : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"}`}><Settings className="size-[17px]" />Settings</button>
    </nav>
    <div className="mt-auto rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-white p-3.5 dark:border-indigo-950 dark:from-indigo-950/40 dark:to-card"><span className="mb-2 flex size-8 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm dark:bg-indigo-950 dark:text-indigo-300"><Sparkles className="size-4" /></span><p className="text-xs font-semibold">A little less lost.</p><p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">Save the links you&apos;ll want to find again.</p><button type="button" onClick={() => onNavigate("settings")} className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-300">Invite a friend<Share2 className="size-3" /></button></div>
    <button type="button" onClick={() => onNavigate("settings")} aria-label="Account settings" className="mt-4 flex items-center gap-3 rounded-lg p-2 text-left transition hover:bg-muted"><span className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-200 to-violet-200 text-[11px] font-semibold text-indigo-800 dark:from-indigo-900 dark:to-violet-900 dark:text-indigo-100">{initials(profile)}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{shownName(profile)}</span><span className="block truncate text-[10px] text-muted-foreground">{profile.displayName?.trim() ? profile.email : "Account settings"}</span></span><Settings className="size-4 text-muted-foreground" /></button>
  </aside>
}

function MobileNavigation({ activeView, onNavigate }: { activeView: View; onNavigate: (view: View) => void }) {
  const items: NavItem[] = [{ id: "library", label: "Library", icon: Library }, { id: "opportunities", label: "Opportunities", icon: CalendarDays }, { id: "applications", label: "Apps", icon: FileText }, { id: "shared", label: "Shared", icon: Users }, { id: "profile", label: "Profile", icon: UserRound }, { id: "settings", label: "Settings", icon: Settings }]
  return <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-border/80 bg-background/95 px-1 pb-[max(0.55rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl md:hidden">{items.map((item) => { const Icon = item.icon; return <button type="button" key={item.id} onClick={() => onNavigate(item.id)} aria-current={activeView === item.id ? "page" : undefined} className={`flex flex-col items-center gap-1 rounded-lg py-1 text-[10px] font-medium transition ${activeView === item.id ? "text-indigo-600 dark:text-indigo-300" : "text-muted-foreground"}`}><Icon className="size-[18px]" />{item.label}</button> })}</nav>
}

function Header({ profile, activeView, search, onSearch, onAdd, dark, onTheme, onNavigate, onShareInbox, pendingShares }: { pendingShares: number; profile: CurrentProfile; activeView: View; search: string; onSearch: (value: string) => void; onAdd: () => void; dark: boolean; onTheme: () => void; onNavigate: (view: View) => void; onShareInbox: () => void }) {
  // Ctrl+K (Cmd+K on a Mac) jumps to the search box, as the hint next to it says.
  const searchRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); searchRef.current?.focus() }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  const titles: Record<View, string> = { library: "All links", review: "Review later", favorites: "Favorites", opportunities: "Opportunities", applications: "My applications", shared: "Shared with me", profile: "Profile & answers", settings: "Settings" }
  return <><header className="sticky top-0 z-30 flex h-[68px] items-center justify-between gap-3 border-b border-border/70 bg-background/90 px-4 backdrop-blur-xl sm:px-7 lg:px-9">
    <div className="flex min-w-0 items-center gap-3"><BrandMark size={32} className="rounded-lg md:hidden" /><div className="min-w-0"><p className="truncate text-xs font-medium text-muted-foreground">{workspaceLabel(profile)}</p><p className="truncate text-sm font-semibold">{titles[activeView]}</p></div></div>
    <div className="flex flex-1 items-center justify-end gap-2 sm:gap-3"><label className="relative hidden w-full max-w-[320px] md:block"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input ref={searchRef} value={search} onChange={(event) => { onSearch(event.target.value); if (event.target.value) onNavigate("library") }} placeholder="Search your links..." aria-label="Search your links" className="h-9 border-border/80 bg-card/70 pl-9 pr-14 text-xs focus-visible:border-indigo-400 focus-visible:ring-indigo-500/15" /><span className="absolute right-2.5 top-1/2 hidden -translate-y-1/2 items-center gap-0.5 rounded border border-border bg-background px-1 py-0.5 text-[9px] text-muted-foreground lg:flex"><Command className="size-2.5" />K</span></label><Button type="button" variant="ghost" size="icon" onClick={onShareInbox} aria-label={pendingShares ? `Open shared links (${pendingShares} waiting)` : "Open shared links"} className="relative text-muted-foreground"><Bell className="size-4" />{pendingShares > 0 && <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-indigo-500 ring-2 ring-background" />}</Button><Button type="button" variant="ghost" size="icon" onClick={onTheme} aria-label={dark ? "Switch to light appearance" : "Switch to dark appearance"} className="text-muted-foreground">{dark ? <Sun className="size-4" /> : <Moon className="size-4" />}</Button><Button type="button" onClick={onAdd} className="h-9 gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white shadow-sm shadow-indigo-600/15 hover:bg-indigo-700 sm:px-3.5"><Plus data-icon="inline-start" /><span className="hidden sm:inline">Add a link</span><span className="sm:hidden">Add</span></Button></div>
  </header>
  {/* Phones: the header has no room for the search box, so it gets its own row. */}
  <div className="sticky top-[68px] z-20 border-b border-border/70 bg-background/90 px-4 py-2 backdrop-blur-xl md:hidden"><label className="relative block"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input type="search" value={search} onChange={(event) => { onSearch(event.target.value); if (event.target.value) onNavigate("library") }} placeholder="Search your links..." aria-label="Search your links" className="h-9 bg-card/70 pl-9 text-sm" /></label></div>
  </>
}

export function LinkVaultApp({ profile, initialItems, initialApplications, initialShares, initialInvites, initialAnswers, initialItemId, initialPrefill }: { initialPrefill?: ItemPrefill; profile: CurrentProfile; initialItems: Item[]; initialApplications: Application[]; initialShares: Share[]; initialInvites: InviteSummary[]; initialAnswers: ProfileEntry[]; initialItemId?: string }) {
  const [activeView, setActiveView] = useState<View>("library")
  const [focusDisplayName, setFocusDisplayName] = useState(false)
  const clearDisplayNameFocus = useCallback(() => setFocusDisplayName(false), [])
  const [links, setLinks] = useState<Item[]>(initialItems)
  const [applications, setApplications] = useState<Application[]>(initialApplications)
  // The item whose "Start application" dialog is open from the link detail page.
  const [startForItem, setStartForItem] = useState<Item>()
  const [shares, setShares] = useState<Share[]>(initialShares)
  const [answers, setAnswers] = useState<ProfileEntry[]>(initialAnswers)
  const [invites, setInvites] = useState<InviteSummary[]>(initialInvites)
  const [search, setSearch] = useState("")
  const [dark, setDark] = useState(false)
  // The add/edit dialog: `key` remounts it so each opening starts from fresh values.
  // A bookmarklet visit (`/?add=...`) opens it right away with the page's address and title.
  const [form, setForm] = useState<{ open: boolean; item?: Item; key: number; prefill?: ItemPrefill }>({ open: Boolean(initialPrefill), key: 0, prefill: initialPrefill })
  // Drop `?add=...` from the address bar, so reloading the page does not open the dialog again.
  useEffect(() => { if (initialPrefill) window.history.replaceState(null, "", "/") }, [initialPrefill])
  const [shareItemId, setShareItemId] = useState<string>()
  const [selectedLinkId, setSelectedLinkId] = useState<string | undefined>(initialItemId)
  const [selectedApplicationId, setSelectedApplicationId] = useState<string>()
  const [toastMessage, setToastMessage] = useState("")
  const selectedLink = links.find((link) => link.id === selectedLinkId)
  const selectedApplication = applications.find((application) => application.id === selectedApplicationId)
  const selectedShareItem = links.find((link) => link.id === shareItemId)
  const pendingShareCount = shares.filter((share) => share.direction === "inbound" && share.status === "pending").length
  const reviewCount = links.filter((item) => item.reminder && !item.reminder.sentAt).length
  const activeApplicationCount = applications.filter((application) => isActiveStatus(application.status)).length
  // Opportunities: items of type opportunity with no application that were not dismissed.
  const openOpportunities = links.filter((item) => item.type === "opportunity" && !item.notApplying && !applications.some((application) => application.itemId === item.id))
  const applicationForLink = selectedLink ? applications.find((application) => application.itemId === selectedLink.id) : undefined

  useEffect(() => { document.documentElement.classList.toggle("dark", dark) }, [dark])
  useEffect(() => { if (!toastMessage) return; const timer = window.setTimeout(() => setToastMessage(""), 3000); return () => window.clearTimeout(timer) }, [toastMessage])

  const replaceItem = (item: Item) => setLinks((current) => current.map((entry) => entry.id === item.id ? item : entry))
  const openAdd = () => setForm((current) => ({ open: true, key: current.key + 1 }))
  const openEdit = (item: Item) => setForm((current) => ({ open: true, item, key: current.key + 1 }))
  const itemSaved = (item: Item, created: boolean) => {
    if (created) {
      setLinks((current) => [item, ...current])
      setSelectedLinkId(undefined)
      setActiveView("library")
      setToastMessage("Link added to your library")
    } else {
      replaceItem(item)
      setToastMessage("Changes saved")
    }
  }
  const openExisting = (id: string) => { setSelectedApplicationId(undefined); setSelectedLinkId(id) }
  const saveItem = async (id: string, input: ItemInput) => {
    const result = await updateItem(id, input)
    if (result.ok) replaceItem(result.item)
    else setToastMessage(result.error)
    return result.ok
  }
  const saveReminder = async (id: string, value: ReminderDraft | null) => {
    const result = await setReminder(id, value)
    if (!result.ok) { setToastMessage(result.error); return false }
    replaceItem(result.item)
    setToastMessage(value ? "Reminder saved" : "Reminder removed")
    return true
  }
  const removeItem = async (id: string) => {
    const result = await deleteItem(id)
    if (!result.ok) { setToastMessage(result.error); return false }
    setLinks((current) => current.filter((item) => item.id !== id))
    setSelectedLinkId(undefined)
    setToastMessage("Saved link deleted")
    return true
  }
  // Applications: every action returns the fresh application, which replaces the local copy.
  const applyResult = (result: ApplicationResult) => {
    if (!result.ok) { setToastMessage(result.error); return false }
    setApplications((current) => current.some((entry) => entry.id === result.application.id) ? current.map((entry) => entry.id === result.application.id ? result.application : entry) : [result.application, ...current])
    return true
  }
  const startApplicationFor = async (itemId: string, input: StartInput): Promise<string | null> => {
    const result = await startApplication(itemId, input)
    if (!result.ok) return result.error
    applyResult(result)
    setLinks((current) => current.map((item) => item.id === itemId ? { ...item, notApplying: false } : item))
    setSelectedLinkId(undefined)
    setSelectedApplicationId(result.application.id)
    setActiveView("applications")
    setToastMessage("Application started")
    return null
  }
  const markNotApplying = async (itemId: string, value: boolean) => {
    const result = await setNotApplying(itemId, value)
    if (!result.ok) { setToastMessage(result.error); return }
    replaceItem(result.item)
    setToastMessage(value ? "Hidden from Opportunities. The link stays in your library." : "Back in Opportunities")
  }
  const saveApplication = async (id: string, input: ApplicationEdit) => applyResult(await updateApplication(id, input))
  const toggleFavorite = async (id: string) => {
    const item = links.find((entry) => entry.id === id)
    if (!item) return
    replaceItem({ ...item, favorite: !item.favorite })
    const result = await setFavorite(id, !item.favorite)
    if (result.ok) replaceItem(result.item)
    else { replaceItem(item); setToastMessage(result.error) }
  }
  const setShareStatus = (id: string, status: Share["status"]) => setShares((current) => current.map((share) => (share.id === id ? { ...share, status, respondedAt: new Date().toISOString() } : share)))
  const acceptSharedLink = async (share: Share) => {
    const result = await acceptShare(share.id)
    if (!result.ok) { setToastMessage(result.error); return }
    setShareStatus(share.id, "accepted")
    const added = result.item
    if (added) setLinks((current) => (current.some((item) => item.id === added.id) ? current : [added, ...current]))
    setToastMessage(result.alreadyInLibrary ? "Already in your library" : "Added to your library")
  }
  const declineSharedLink = async (share: Share) => {
    const result = await declineShare(share.id)
    if (!result.ok) { setToastMessage(result.error); return }
    setShareStatus(share.id, "declined")
  }
  // Opens the user's own copy of a shared link (matched by URL).
  const openByUrl = (url: string) => {
    const target = normalizeUrl(url)
    const match = links.find((item) => normalizeUrl(item.url) === target)
    if (match) { setSelectedApplicationId(undefined); setSelectedLinkId(match.id) }
  }
  // Returns an error message, or null when saved.
  const saveAnswer = async (input: ProfileEntryInput, id: string | null) => {
    const result = await saveProfileEntry(id, input)
    if (!result.ok) return result.error
    setAnswers((current) => (id ? current.map((entry) => (entry.id === id ? result.entry : entry)) : [result.entry, ...current]))
    setToastMessage(id ? "Profile answer updated" : "Profile answer saved")
    return null
  }
  const deleteAnswer = async (id: string) => {
    const result = await deleteProfileEntry(id)
    if (!result.ok) { setToastMessage(result.error); return false }
    setAnswers((current) => current.filter((entry) => entry.id !== id))
    setToastMessage("Profile answer deleted")
    return true
  }

  const notifyCopy = async (value: string) => {
    try { await navigator.clipboard.writeText(value) } catch { /* Clipboard may be unavailable in an embedded preview. */ }
    setToastMessage("Copied to clipboard")
  }

  const renderPage = () => {
    if (selectedLink) return <LinkDetailView key={`${selectedLink.id}:${selectedLink.updatedAt}`} item={selectedLink} application={applicationForLink} timeZone={profile.timezone} onSetReminder={(value) => saveReminder(selectedLink.id, value)} onBack={() => setSelectedLinkId(undefined)} onSave={(input) => saveItem(selectedLink.id, input)} onToggleFavorite={() => void toggleFavorite(selectedLink.id)} onEdit={() => openEdit(selectedLink)} onShare={() => setShareItemId(selectedLink.id)} onStartApplication={() => setStartForItem(selectedLink)} onOpenApplication={() => { setSelectedApplicationId(applicationForLink?.id); setSelectedLinkId(undefined); setActiveView("applications") }} onRestoreOpportunity={() => void markNotApplying(selectedLink.id, false)} onDelete={() => removeItem(selectedLink.id)} onToast={setToastMessage} />
    if (activeView === "library" || activeView === "review" || activeView === "favorites") return <LibraryView key={activeView} items={links} search={search} initialMode={activeView} onOpen={(item) => setSelectedLinkId(item.id)} onToggleFavorite={(id) => void toggleFavorite(id)} onAddLink={openAdd} />
    if (activeView === "applications" && selectedApplication) return <ApplicationDetail key={selectedApplication.id} application={selectedApplication} item={links.find((item) => item.id === selectedApplication.itemId)} timeZone={profile.timezone} onBack={() => setSelectedApplicationId(undefined)} onSave={(input) => saveApplication(selectedApplication.id, input)} onAddEntry={async (label) => applyResult(await addChecklistEntry(selectedApplication.id, label))} onToggleEntry={(entryId, done) => void setChecklistEntryDone(entryId, done).then(applyResult)} onRemoveEntry={(entryId) => void removeChecklistEntry(entryId).then(applyResult)} onOpenLink={(item) => setSelectedLinkId(item.id)} />
    if (activeView === "opportunities") return <OpportunitiesView items={openOpportunities} onOpen={(item) => setSelectedLinkId(item.id)} onStart={startApplicationFor} onNotApplying={(itemId) => void markNotApplying(itemId, true)} />
    if (activeView === "applications") return <ApplicationsView applications={applications} items={links} timeZone={profile.timezone} onOpen={(application) => setSelectedApplicationId(application.id)} />
    if (activeView === "shared") return <SharedInboxView shares={shares} onAccept={acceptSharedLink} onDecline={declineSharedLink} onOpenUrl={openByUrl} />
    if (activeView === "profile") return <ProfileAnswersView profile={profile} answers={answers} onSaveAnswer={saveAnswer} onDeleteAnswer={deleteAnswer} onCopy={(value) => void notifyCopy(value)} onEditProfile={() => { setFocusDisplayName(true); setActiveView("settings") }} />
    return <SettingsView profile={profile} invites={invites} onInvitesChange={setInvites} onCopy={(value) => void notifyCopy(value)} focusDisplayName={focusDisplayName} onDisplayNameFocused={clearDisplayNameFocus} dark={dark} onThemeChange={setDark} />
  }

  return <div className="flex min-h-screen bg-background text-foreground">
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:shadow-lg">Skip to content</a>
    <Sidebar profile={profile} activeView={activeView} onNavigate={(view) => { setActiveView(view); setSelectedLinkId(undefined); setSelectedApplicationId(undefined) }} pendingShares={pendingShareCount} reviewCount={reviewCount} opportunityCount={openOpportunities.length} activeApplicationCount={activeApplicationCount} />
    <div className="flex min-h-screen min-w-0 flex-1 flex-col"><Header profile={profile} pendingShares={pendingShareCount} activeView={activeView} search={search} onSearch={(value) => { setSearch(value); setSelectedLinkId(undefined); setSelectedApplicationId(undefined) }} onAdd={openAdd} dark={dark} onTheme={() => setDark((value) => !value)} onNavigate={(view) => { setActiveView(view); setSelectedLinkId(undefined); setSelectedApplicationId(undefined) }} onShareInbox={() => { setActiveView("shared"); setSelectedLinkId(undefined); setSelectedApplicationId(undefined) }} />
      <main id="main" tabIndex={-1} className="min-w-0 flex-1 pb-20 outline-none md:pb-0">{renderPage()}</main>
    </div>
    <MobileNavigation activeView={activeView} onNavigate={(view) => { setActiveView(view); setSelectedLinkId(undefined); setSelectedApplicationId(undefined) }} />
    <ItemFormDialog key={form.key} open={form.open} item={form.item} prefill={form.prefill} timeZone={profile.timezone} onOpenChange={(open) => setForm((current) => ({ ...current, open }))} onSaved={itemSaved} onOpenExisting={openExisting} />
    <StartDialog open={Boolean(startForItem)} onOpenChange={(open) => { if (!open) setStartForItem(undefined) }} title={startForItem?.title ?? ""} onStart={(input) => startForItem ? startApplicationFor(startForItem.id, input) : Promise.resolve(null)} />
    <ShareLinkDialog open={Boolean(shareItemId)} onOpenChange={(open) => { if (!open) setShareItemId(undefined) }} item={selectedShareItem} onSent={(share) => setShares((current) => [share, ...current])} onToast={setToastMessage} />
    <div className={`pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 transition-all duration-200 md:bottom-6 ${toastMessage ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`} aria-live="polite" aria-atomic="true"><div className="flex items-center gap-2 rounded-xl border border-border/70 bg-foreground px-4 py-3 text-xs font-medium text-background shadow-xl shadow-slate-950/15"><span className="flex size-5 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-400"><CheckIcon /></span>{toastMessage}</div></div>
  </div>
}

function CheckIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="size-3"><path d="m4 10 4 4 8-8" /></svg>
}
