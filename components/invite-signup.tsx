"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Sparkles, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AuthShell, authErrorClass, authInputClass } from "@/components/auth-shell"
import { redeemInvite, type RedeemState } from "@/app/invite/[code]/actions"

const signInFooter = <>Already have an account? <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-300">Sign in</Link></>

export function InviteSignup({ code }: { code: string }) {
  const [state, action, pending] = useActionState<RedeemState, FormData>(redeemInvite, {})
  const [showPassword, setShowPassword] = useState(false)
  return <AuthShell icon={<Sparkles className="size-5" />} title="You've been invited" subtitle="A friend saved a little space for you. Create an account to join them." footer={signInFooter}>
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="code" value={code} />
      <label className="flex flex-col gap-2 text-xs font-medium">Your name<span className="relative"><UserRound className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input name="name" autoComplete="name" required maxLength={100} defaultValue={state.name} placeholder="How your name appears" className={`${authInputClass} pl-9`} /></span></label>
      <label className="flex flex-col gap-2 text-xs font-medium">Email address<span className="relative"><Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input name="email" type="email" autoComplete="email" required maxLength={254} defaultValue={state.email} placeholder="you@example.com" className={`${authInputClass} pl-9`} /></span></label>
      <label className="flex flex-col gap-2 text-xs font-medium">Password<span className="relative"><LockKeyhole className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={8} maxLength={72} placeholder="At least 8 characters" className={`${authInputClass} pl-9 pr-10`} /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></span></label>
      {state.error && <p role="alert" className={authErrorClass}>{state.error}</p>}
      <Button type="submit" disabled={pending} className="mt-1 h-10 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">{pending ? "Creating your account…" : "Create account"}<ArrowRight data-icon="inline-end" /></Button>
    </form>
  </AuthShell>
}

export function InviteUnavailable() {
  return <AuthShell icon={<Sparkles className="size-5" />} title="This invite can't be used" subtitle="It was already used, has expired, or was revoked. Ask your friend for a new invite link." footer={signInFooter}>
    <Link href="/login" className="flex h-10 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white transition hover:bg-indigo-700">Go to sign in<ArrowRight className="size-4" /></Link>
  </AuthShell>
}
