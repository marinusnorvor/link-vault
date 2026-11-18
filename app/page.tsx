import { redirect } from "next/navigation"
import { LinkVaultApp } from "@/components/link-vault-app"
import { listApplications, listItems } from "@/lib/items/queries"
import { getCurrentProfile } from "@/lib/profile"

// `?item=<id>` opens that saved link directly (used by the extension's "Open in app").
export default async function Page({ searchParams }: { searchParams: Promise<{ item?: string | string[] }> }) {
  const profile = await getCurrentProfile()
  if (!profile) redirect("/login")
  const [items, applications, params] = await Promise.all([listItems(), listApplications(), searchParams])
  const requested = typeof params.item === "string" ? params.item : undefined
  const initialItemId = items.some((item) => item.id === requested) ? requested : undefined
  return <LinkVaultApp profile={profile} initialItems={items} initialApplications={applications} initialItemId={initialItemId} />
}
