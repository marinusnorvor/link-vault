// CSV export of a user's library (ARCHITECTURE.md, CSV export). Every cell goes through csvCell,
// which neutralizes spreadsheet formulas.
import { csvCell } from "@/lib/csv"
import { APPLICATION_STATUS_LABELS, ITEM_TYPE_LABELS, type Application, type Item } from "@/lib/types"
import { utcToZoned } from "@/lib/zoned-time"

export const EXPORT_HEADER = [
  "Title", "URL", "Type", "Organization", "Tags", "Description", "Note", "Favorite", "Saved on",
  "Authors", "Published", "Publisher or journal", "DOI", "Application status", "Deadline", "Reminder",
] as const

function zoned(instant: string | null | undefined, timeZone: string, withTime: boolean): string {
  if (!instant) return ""
  const { date, time } = utcToZoned(instant, timeZone)
  return withTime ? `${date} ${time}` : date
}

export function exportRow(item: Item, application: Application | undefined, timeZone: string): string[] {
  return [
    item.title,
    item.url,
    ITEM_TYPE_LABELS[item.type],
    item.organization ?? "",
    item.tags.join("; "),
    item.description ?? "",
    item.note ?? "",
    item.favorite ? "yes" : "no",
    zoned(item.createdAt, timeZone, false),
    item.authors.join("; "),
    item.publishedOn ?? "",
    item.publisher ?? "",
    item.doi ?? "",
    application ? APPLICATION_STATUS_LABELS[application.status] : "",
    zoned(application?.deadline, timeZone, false),
    zoned(item.reminder?.remindAt, timeZone, true),
  ]
}

// The CSV as chunks of lines (header first), so a large library can be streamed.
export function* exportLines(items: Item[], applications: Application[], timeZone: string): Generator<string> {
  const byItem = new Map(applications.map((application) => [application.itemId, application]))
  yield EXPORT_HEADER.map(csvCell).join(",")
  for (const item of items) yield exportRow(item, byItem.get(item.id), timeZone).map(csvCell).join(",")
}
