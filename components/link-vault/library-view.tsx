"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Bell, BookOpen, Check, Grid2X2, Heart, List, Puzzle, Search, Star } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ItemImage, SiteIcon } from "@/components/link-vault/item-image"
import { useDefaultLibraryLayout } from "@/lib/preferences"
import { ITEM_TYPES, ITEM_TYPE_LABELS, type Item, type ItemType } from "@/lib/types"
import { displayHost } from "@/lib/url/normalize"

const typeFilters: ("all" | ItemType)[] = ["all", ...ITEM_TYPES]

type LibraryViewProps = {
  items: Item[]
  search: string
  onOpen: (item: Item) => void
  onToggleFavorite: (id: string) => void
  onAddLink: () => void
  initialMode?: "library" | "review" | "favorites"
}

function shortDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

export function siteLabel(item: Pick<Item, "siteName" | "url">) {
  return item.siteName || displayHost(item.url)
}

function LinkCard({ item, onOpen, onToggleFavorite, listMode }: { item: Item; onOpen: () => void; onToggleFavorite: () => void; listMode: boolean }) {
  return (
    <Card className={`group relative overflow-hidden border-border/75 bg-card p-0 transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-[0_12px_28px_-18px_rgba(67,56,202,0.28)] dark:hover:border-indigo-900 ${listMode ? "sm:flex sm:min-h-[172px] sm:flex-row" : ""}`}>
      <button type="button" onClick={onOpen} className={`block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${listMode ? "sm:flex sm:items-stretch" : ""}`} aria-label={`Open ${item.title}`}>
        <div className={`relative overflow-hidden bg-muted ${listMode ? "h-36 sm:h-auto sm:w-56 sm:shrink-0" : "h-44"}`}>
          <ItemImage src={item.imageUrl} title={item.title} url={item.url} imgClassName="transition-transform duration-500 group-hover:scale-[1.03]" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/25 via-transparent to-transparent" />
          <Badge className="absolute bottom-3 left-3 border border-white/40 bg-white/90 text-slate-700 shadow-sm backdrop-blur-sm hover:bg-white/90">{ITEM_TYPE_LABELS[item.type]}</Badge>
          {item.reminder && !item.reminder.sentAt && <span className="absolute right-14 top-3 flex size-8 items-center justify-center rounded-full border border-white/60 bg-white/90 text-indigo-600 shadow-sm" title="Reminder set" aria-label="Reminder set"><Bell className="size-4" /></span>}
        </div>
        <div className={`flex min-w-0 flex-1 flex-col ${listMode ? "p-4 sm:py-5 sm:pl-5 sm:pr-14" : "p-4"}`}>
          <div className="mb-2 flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
            <SiteIcon url={item.url} />
            <span className="truncate">{siteLabel(item)}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{shortDate(item.createdAt)}</span>
          </div>
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-5 tracking-[-0.02em] text-foreground transition-colors group-hover:text-indigo-700 dark:group-hover:text-indigo-300">{item.title}</h3>
          <p className={`mt-2 text-[13px] leading-[1.55] text-muted-foreground ${listMode ? "line-clamp-2 max-w-2xl" : "line-clamp-2 min-h-10"}`}>{item.description}</p>
          <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
            {item.tags.slice(0, listMode ? 4 : 3).map((tag) => <Badge key={tag} variant="secondary" className="rounded-md bg-muted/75 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">{tag}</Badge>)}
            {item.tags.length > (listMode ? 4 : 3) && <span className="text-[10px] text-muted-foreground">+{item.tags.length - (listMode ? 4 : 3)}</span>}
          </div>
        </div>
      </button>
      <Button type="button" variant="ghost" size="icon-sm" onClick={(event) => { event.stopPropagation(); onToggleFavorite() }} aria-label={item.favorite ? "Remove from favorites" : "Add to favorites"} aria-pressed={item.favorite} className="absolute right-3 top-3 rounded-full bg-white/90 text-slate-500 shadow-sm backdrop-blur-sm hover:bg-white hover:text-amber-500 dark:bg-slate-950/75 dark:text-slate-300 dark:hover:bg-slate-900">
        <Star className={`size-4 ${item.favorite ? "fill-amber-400 text-amber-500" : ""}`} />
      </Button>
    </Card>
  )
}

export function LibraryView({ items, search, onOpen, onToggleFavorite, onAddLink, initialMode = "library" }: LibraryViewProps) {
  const [activeType, setActiveType] = useState<(typeof typeFilters)[number]>("all")
  const [tag, setTag] = useState("All tags")
  const [favoritesOnly, setFavoritesOnly] = useState(initialMode === "favorites")
  const [hasReminder, setHasReminder] = useState(initialMode === "review")
  const [sort, setSort] = useState(initialMode === "review" ? "Reminder date" : "Newest")
  // Starts from the per-browser default (Settings); the toggle overrides it for this visit.
  const defaultLayout = useDefaultLibraryLayout()
  const [layoutChoice, setLayout] = useState<"grid" | "list" | null>(null)
  const layout = layoutChoice ?? defaultLayout
  const reviewOnly = initialMode === "review"

  const allTags = useMemo(() => Array.from(new Set(items.flatMap((item) => item.tags))).sort(), [items])
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    const next = items.filter((item) => {
      const matchesSearch = !term || [item.title, siteLabel(item), item.description ?? "", item.organization ?? "", item.note ?? "", ...item.tags].join(" ").toLowerCase().includes(term)
      return matchesSearch && (activeType === "all" || item.type === activeType) && (tag === "All tags" || item.tags.includes(tag)) && (!hasReminder || Boolean(item.reminder)) && (!favoritesOnly || item.favorite)
    })
    return [...next].sort((a, b) => {
      if (sort === "Oldest") return a.createdAt.localeCompare(b.createdAt)
      if (sort === "Title") return a.title.localeCompare(b.title)
      if (sort === "Reminder date") return (a.reminder?.remindAt ?? "9999").localeCompare(b.reminder?.remindAt ?? "9999")
      return b.createdAt.localeCompare(a.createdAt)
    })
  }, [items, search, activeType, tag, hasReminder, favoritesOnly, sort])

  return (
    <div className="mx-auto w-full max-w-[1440px] px-5 pb-10 pt-8 sm:px-8 lg:px-10">
      <div className="mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-300"><BookOpen className="size-3.5" /> PERSONAL KNOWLEDGE SPACE</div>
          <h1 className="text-3xl font-semibold tracking-[-0.045em] sm:text-[34px]">Your library</h1>
          <p className="mt-2 text-sm text-muted-foreground">A thoughtful home for the things worth coming back to.</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="flex size-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><BookOpen className="size-4" /></span>
          <span><strong className="font-semibold text-foreground">{items.length} {items.length === 1 ? "link" : "links"}</strong> saved so far</span>
        </div>
      </div>

      <div className="mb-5 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {typeFilters.map((type) => <button key={type} type="button" onClick={() => setActiveType(type)} aria-pressed={activeType === type} className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-medium transition-colors ${activeType === type ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/20" : "border border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"}`}>{type === "all" ? "All" : ITEM_TYPE_LABELS[type]}</button>)}
      </div>

      <div className="mb-5 flex flex-col gap-3 border-b border-border/75 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <span className="sr-only">Filter by tag</span>
            <select value={tag} onChange={(event) => setTag(event.target.value)} className="h-9 min-w-[128px] appearance-none rounded-lg border border-border bg-card px-3 pr-8 text-xs font-medium text-foreground outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/15">
              <option>All tags</option>{allTags.map((itemTag) => <option key={itemTag}>{itemTag}</option>)}
            </select>
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">⌄</span>
          </label>
          <button type="button" onClick={() => setHasReminder((value) => !value)} aria-pressed={hasReminder} className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition ${hasReminder ? "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-200" : "border-border bg-card text-muted-foreground hover:bg-muted"}`}><Bell className="size-3.5" />Has reminder</button>
          <button type="button" onClick={() => setFavoritesOnly((value) => !value)} aria-pressed={favoritesOnly} className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition ${favoritesOnly ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200" : "border-border bg-card text-muted-foreground hover:bg-muted"}`}><Heart className={`size-3.5 ${favoritesOnly ? "fill-current" : ""}`} />Favorites</button>
          {(activeType !== "all" || tag !== "All tags" || favoritesOnly || hasReminder) && <button type="button" onClick={() => { setActiveType("all"); setTag("All tags"); setFavoritesOnly(false); setHasReminder(false) }} className="px-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-300">Clear filters</button>}
        </div>
        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">Sort by <select value={sort} onChange={(event) => setSort(event.target.value)} className="h-9 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground outline-none focus:border-indigo-400"><option>Newest</option><option>Oldest</option><option>Title</option><option>Reminder date</option></select></label>
          <div className="flex items-center rounded-lg border border-border bg-card p-0.5">
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Grid view" aria-pressed={layout === "grid"} onClick={() => setLayout("grid")} className={`size-8 ${layout === "grid" ? "bg-muted text-indigo-600" : "text-muted-foreground"}`}><Grid2X2 className="size-4" /></Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="List view" aria-pressed={layout === "list"} onClick={() => setLayout("list")} className={`size-8 ${layout === "list" ? "bg-muted text-indigo-600" : "text-muted-foreground"}`}><List className="size-4" /></Button>
          </div>
        </div>
      </div>

      {filtered.length > 0 ? <div className={layout === "grid" ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" : "flex flex-col gap-3"}>
        {filtered.map((item) => <LinkCard key={item.id} item={item} onOpen={() => onOpen(item)} onToggleFavorite={() => onToggleFavorite(item.id)} listMode={layout === "list"} />)}
      </div> : <div className="flex min-h-[340px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 px-6 text-center">
        <span className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300"><Search className="size-5" /></span>
        <h2 className="text-base font-semibold">{reviewOnly && hasReminder ? "Nothing to review yet" : items.length === 0 ? "Your library is empty" : "No saved links found"}</h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">{reviewOnly && hasReminder ? "Links with a review reminder show up here. Set one on any link's page." : items.length === 0 ? "Save a link to start building your library." : "Try adjusting your search or filters."}</p>
        {!(reviewOnly && hasReminder) && <Button type="button" onClick={onAddLink} className="mt-5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"><Check data-icon="inline-start" />{items.length === 0 ? "Add your first link" : "Add a link"}</Button>}
        {items.length === 0 && !reviewOnly && <div className="mt-8 flex w-full max-w-md items-center gap-3 rounded-xl border border-border/75 bg-background p-4 text-left shadow-sm shadow-slate-900/[0.02]"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"><Puzzle className="size-4" /></span><div className="min-w-0 flex-1"><p className="text-sm font-semibold">Install the extension</p><p className="mt-0.5 text-xs text-muted-foreground">Save pages straight from Chrome or Edge with one click.</p></div><Link href="/extension" className="shrink-0 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline dark:text-indigo-300">Get it</Link></div>}
      </div>}
    </div>
  )
}
