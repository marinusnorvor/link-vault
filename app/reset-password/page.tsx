import type { Metadata } from "next"
import { ResetPassword } from "@/components/password-reset"

export const metadata: Metadata = { title: "Choose a new password · Link Vault", referrer: "no-referrer" }

// The token stays in the page until the form is submitted (see app/reset-password/actions.ts).
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token_hash?: string | string[] }> }) {
  const { token_hash } = await searchParams
  return <ResetPassword tokenHash={typeof token_hash === "string" ? token_hash : null} />
}
