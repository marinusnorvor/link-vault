import { AuthExperience } from "@/components/auth-experience"
import { safeNextPath } from "@/lib/auth/route-access"

// `?next=` (set by the proxy) is where to go after signing in; only same-site paths are kept.
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = safeNextPath((await searchParams).next) ?? undefined
  return <AuthExperience next={next} />
}
