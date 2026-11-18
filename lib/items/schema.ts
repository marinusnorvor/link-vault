import { z } from "zod"
import { ITEM_TYPES } from "@/lib/types"
import { normalizeUrl } from "@/lib/url/normalize"

// Optional text: trimmed, empty becomes null.
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .nullish()
    .transform((value) => (value ? value : null))

const httpUrl = z
  .string()
  .trim()
  .min(1, "Enter a link.")
  .max(2048, "That link is too long.")
  .refine((value) => normalizeUrl(value) !== null, "Enter a complete link starting with https:// or http://.")

const optionalHttpUrl = z
  .string()
  .trim()
  .max(2048, "That image link is too long.")
  .nullish()
  .transform((value) => (value ? value : null))
  .refine((value) => value === null || normalizeUrl(value) !== null, "The image link must start with https:// or http://.")

// "2026", "2026-03" or "2026-03-14" (missing parts become 01). Empty means no date.
export const publishedOnSchema = z
  .string()
  .trim()
  .nullish()
  .transform((value, ctx) => {
    if (!value) return null
    const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/.exec(value)
    const [year, month = "01", day = "01"] = match ? match.slice(1) : []
    const date = match ? new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))) : null
    const iso = date ? date.toISOString().slice(0, 10) : ""
    if (!match || iso !== `${year}-${month}-${day}` || Number(year) < 1000) {
      ctx.addIssue({ code: "custom", message: "Use a year (2026), year and month (2026-03) or a full date (2026-03-14)." })
      return z.NEVER
    }
    return iso
  })

const tagName = z.string().trim().min(1).max(50, "Tags can be at most 50 characters.")

export const itemInputSchema = z.object({
  url: httpUrl,
  title: z.string().trim().min(1, "Add a title for this link.").max(500, "Use at most 500 characters."),
  description: optionalText(5000),
  imageUrl: optionalHttpUrl,
  siteName: optionalText(200),
  type: z.enum(ITEM_TYPES),
  organization: optionalText(200),
  note: optionalText(20000),
  favorite: z.boolean(),
  tags: z.array(tagName).max(20, "Use at most 20 tags."),
  authors: z.array(z.string().trim().min(1).max(200)).max(50, "Use at most 50 authors."),
  publishedOn: publishedOnSchema,
  publisher: optionalText(300),
  doi: optionalText(200),
})

export type ItemInput = z.input<typeof itemInputSchema>
export type ParsedItemInput = z.output<typeof itemInputSchema>

// Splits "Smith, J.; Doe, A." into authors. Semicolons separate people because APA names contain commas.
export function splitAuthors(value: string): string[] {
  return value.split(/[;\n]/).map((author) => author.trim()).filter(Boolean)
}

// Splits "research, reading list" into tags.
export function splitTags(value: string): string[] {
  return value.split(",").map((tag) => tag.trim()).filter(Boolean)
}

// Shows a stored date the way it was most likely typed: "2026-01-01" becomes "2026".
export function publishedOnForInput(value: string | null): string {
  if (!value) return ""
  if (value.endsWith("-01-01")) return value.slice(0, 4)
  return value
}

// First readable error message from a failed parse.
export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form and try again."
}
