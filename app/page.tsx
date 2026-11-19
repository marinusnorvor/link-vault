import { redirect } from "next/navigation"
import { LinkVaultApp } from "@/components/link-vault-app"
import { parsePrefill } from "@/lib/items/prefill"
import { listApplications, listItems, listProfileEntries } from "@/lib/items/queries"
import { getCurrentProfile } from "@/lib/profile"
import { listInvites, listShares } from "@/lib/shares/queries"

// `?item=<id>` opens that saved link directly (used by the extension's "Open in app").
// `?add=<url>&title=<title>` opens the Add link dialog pre-filled (the bookmarklet; checked in lib/items/prefill.ts).
export default async function Page({ searchParams }: { searchParams: Promise<{ item?: string | string[]; add?: string | string[]; title?: string | string[] }> }) {
  const profile = await getCurrentProfile()
  if (!profile) redirect("/login")
  const [items, applications, shares, invites, answers, params] = await Promise.all([listItems(), listApplications(), listShares(profile.id), listInvites(), listProfileEntries(), searchParams])
  const requested = typeof params.item === "string" ? params.item : undefined
  const initialItemId = items.some((item) => item.id === requested) ? requested : undefined
  return <LinkVaultApp profile={profile} initialItems={items} initialApplications={applications} initialShares={shares} initialInvites={invites} initialAnswers={answers} initialItemId={initialItemId} initialPrefill={parsePrefill(params)} />
}
