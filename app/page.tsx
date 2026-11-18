import { redirect } from "next/navigation"
import { LinkVaultApp } from "@/components/link-vault-app"
import { getCurrentProfile } from "@/lib/profile"

export default async function Page() {
  const profile = await getCurrentProfile()
  if (!profile) redirect("/login")
  return <LinkVaultApp profile={profile} />
}
