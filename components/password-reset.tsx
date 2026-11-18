"use client"

import { useActionState } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight, KeyRound, LockKeyhole, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AuthShell, authErrorClass, authInputClass, authNoticeClass } from "@/components/auth-shell"
import { requestPasswordReset, resetPassword, type ResetPasswordState, type ResetRequestState } from "@/app/reset-password/actions"

const backToLogin = <Link href="/login" className="mb-9 inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white md:mb-11"><ArrowLeft className="size-3.5" />Back to sign in</Link>

export function ForgotPassword() {
  const [state, action, pending] = useActionState<ResetRequestState, FormData>(requestPasswordReset, {})
  return <AuthShell icon={<KeyRound className="size-5" />} title="Forgot your password?" subtitle="Enter your email and we'll send you a link to choose a new one." back={backToLogin}>
    {state.sent ? <p role="status" className={authNoticeClass}>If an account exists for that email, a reset link is on its way. It works once and expires within an hour. Check your spam folder if it does not arrive.</p> : <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-2 text-xs font-medium">Email address<span className="relative"><Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" className={`${authInputClass} pl-9`} /></span></label>
      {state.error && <p role="alert" className={authErrorClass}>{state.error}</p>}
      <Button type="submit" disabled={pending} className="mt-1 h-10 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">{pending ? "Sending…" : "Send reset link"}<ArrowRight data-icon="inline-end" /></Button>
    </form>}
  </AuthShell>
}

export function ResetPassword({ tokenHash }: { tokenHash: string | null }) {
  const [state, action, pending] = useActionState<ResetPasswordState, FormData>(resetPassword, {})
  return <AuthShell icon={<LockKeyhole className="size-5" />} title="Choose a new password" subtitle="Use at least 8 characters. You'll be signed in afterwards." back={backToLogin}>
    {!tokenHash ? <p role="alert" className={authErrorClass}>This reset link is incomplete. <Link href="/forgot-password" className="font-semibold underline">Request a new one</Link>.</p> : <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <label className="flex flex-col gap-2 text-xs font-medium">New password<span className="relative"><LockKeyhole className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} className={`${authInputClass} pl-9`} /></span></label>
      <label className="flex flex-col gap-2 text-xs font-medium">Repeat new password<span className="relative"><LockKeyhole className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input name="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={72} className={`${authInputClass} pl-9`} /></span></label>
      {state.error && <p role="alert" className={authErrorClass}>{state.error} {state.error.includes("Request a new one") && <Link href="/forgot-password" className="font-semibold underline">Request a new link</Link>}</p>}
      <Button type="submit" disabled={pending} className="mt-1 h-10 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">{pending ? "Saving…" : "Set new password"}<ArrowRight data-icon="inline-end" /></Button>
    </form>}
  </AuthShell>
}
