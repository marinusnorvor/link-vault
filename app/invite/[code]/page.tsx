import { AuthExperience } from "@/components/auth-experience"

export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  await params
  return <AuthExperience mode="invite" />
}
