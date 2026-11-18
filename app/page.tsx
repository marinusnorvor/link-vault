import { redirect } from "next/navigation"
import { LinkVaultApp } from "@/components/link-vault-app"
import { listItems } from "@/lib/items/queries"
import { getCurrentProfile } from "@/lib/profile"

export default async function Page() {
  const profile = await getCurrentProfile()
  if (!profile) redirect("/login")
  const items = await listItems()
  return <LinkVaultApp profile={profile} initialItems={items} />
}
