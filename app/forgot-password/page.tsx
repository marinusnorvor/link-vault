import type { Metadata } from "next"
import { ForgotPassword } from "@/components/password-reset"

export const metadata: Metadata = { title: "Forgot password · Link Vault" }

export default function ForgotPasswordPage() {
  return <ForgotPassword />
}
