// App-level types that mirror the database (lib/database.types.ts is generated from it).
import type { Database } from "@/lib/database.types"

type Tables = Database["public"]["Tables"]
export type ItemRow = Tables["items"]["Row"]
export type ItemType = Database["public"]["Enums"]["item_type"]
export type ItemSource = Database["public"]["Enums"]["item_source"]

export const ITEM_TYPES = ["opportunity", "article", "book", "paper", "tool", "other"] as const satisfies readonly ItemType[]

export const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  opportunity: "Opportunity",
  article: "Article",
  book: "Book",
  paper: "Paper",
  tool: "Tool",
  other: "Other",
}

// Types that show citation fields and an APA citation.
export function hasCitation(type: ItemType): boolean {
  return type === "article" || type === "book" || type === "paper"
}

export type Item = {
  id: string
  url: string
  title: string
  description: string | null
  imageUrl: string | null
  siteName: string | null
  type: ItemType
  organization: string | null
  note: string | null
  favorite: boolean
  notApplying: boolean
  source: ItemSource
  authors: string[]
  publishedOn: string | null
  publisher: string | null
  doi: string | null
  tags: string[]
  reminder: ItemReminder | null
  createdAt: string
  updatedAt: string
}

// remindAt is a UTC instant; sentAt is set once the reminder job has claimed (and emailed) it.
export type ItemReminder = { remindAt: string; sentAt: string | null }

// Columns to select for an item, including its tag names and reminder.
export const ITEM_SELECT = "*, item_tags(tags(name)), reminders(remind_at, sent_at)" as const

type ReminderRow = { remind_at: string; sent_at: string | null }
type ItemRowWithTags = ItemRow & { item_tags?: { tags: { name: string } | null }[] | null; reminders?: ReminderRow | ReminderRow[] | null }

export function itemFromRow(row: ItemRowWithTags): Item {
  const tags = (row.item_tags ?? [])
    .map((link) => link.tags?.name)
    .filter((name): name is string => Boolean(name))
    .sort((a, b) => a.localeCompare(b))
  const reminderRow = Array.isArray(row.reminders) ? row.reminders[0] : row.reminders
  return {
    id: row.id,
    url: row.url,
    title: row.title,
    description: row.description,
    imageUrl: row.image_url,
    siteName: row.site_name,
    type: row.type,
    organization: row.organization,
    note: row.note,
    favorite: row.favorite,
    notApplying: row.not_applying,
    source: row.source,
    authors: row.authors ?? [],
    publishedOn: row.published_on,
    publisher: row.publisher,
    doi: row.doi,
    tags,
    reminder: reminderRow ? { remindAt: reminderRow.remind_at, sentAt: reminderRow.sent_at } : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

// ---------------------------------------------------------------------------------------------
// Applications (Milestone 4)
// ---------------------------------------------------------------------------------------------
export type ApplicationStatus = Database["public"]["Enums"]["application_status"]
export const APPLICATION_STATUSES = ["preparing", "applied", "interview", "offer", "rejected"] as const satisfies readonly ApplicationStatus[]
export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  preparing: "Preparing",
  applied: "Applied",
  interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
}
// Still in progress (counted as "active" in the sidebar).
export function isActiveStatus(status: ApplicationStatus): boolean {
  return status === "preparing" || status === "applied" || status === "interview"
}

export type ChecklistEntry = { id: string; label: string; done: boolean; position: number }

export type Application = {
  id: string
  itemId: string
  status: ApplicationStatus
  deadline: string | null // UTC instant
  appliedOn: string | null // YYYY-MM-DD
  notes: string | null
  checklist: ChecklistEntry[]
  createdAt: string
  updatedAt: string
}

export const APPLICATION_SELECT = "*, checklist_entries(id, label, done, position, created_at)" as const

type ApplicationRow = Tables["applications"]["Row"] & {
  checklist_entries?: { id: string; label: string; done: boolean; position: number; created_at: string }[] | null
}

export function applicationFromRow(row: ApplicationRow): Application {
  const checklist = [...(row.checklist_entries ?? [])]
    .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))
    .map(({ id, label, done, position }) => ({ id, label, done, position }))
  return {
    id: row.id,
    itemId: row.item_id,
    status: row.status,
    deadline: row.deadline,
    appliedOn: row.applied_on,
    notes: row.notes,
    checklist,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

// ---------------------------------------------------------------------------------------------
// Invites and shares (Milestone 7)
// ---------------------------------------------------------------------------------------------
export type InviteSummary = {
  id: string
  state: "unused" | "used" | "revoked" | "expired"
  createdAt: string
  expiresAt: string
  usedAt: string | null
}

export type ShareStatus = Database["public"]["Enums"]["share_status"]

export type Share = {
  id: string
  direction: "inbound" | "outbound"
  status: ShareStatus
  message: string | null
  createdAt: string
  respondedAt: string | null
  // The other person: the sender for inbound shares, the recipient for outbound ones.
  person: { name: string; email: string | null }
  link: { url: string; title: string; description: string | null; imageUrl: string | null; siteName: string | null; type: ItemType; note: string | null }
}

// ---------------------------------------------------------------------------------------------
// Profile & answers (Milestone 8)
// ---------------------------------------------------------------------------------------------
export const PROFILE_CATEGORIES = ["Bio", "Education", "Essay answers", "Other"] as const

export type ProfileEntry = { id: string; label: string; body: string; category: string | null; createdAt: string }

export function profileEntryFromRow(row: Tables["profile_entries"]["Row"]): ProfileEntry {
  return { id: row.id, label: row.label, body: row.body, category: row.category, createdAt: row.created_at }
}
