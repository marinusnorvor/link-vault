"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AuthShell, authErrorClass, authInputClass } from "@/components/auth-shell"
import { signIn, type SignInState } from "@/app/login/actions"

// The sign-in page. (Invite signup lives in components/invite-signup.tsx.)
export function AuthExperience({ next }: { next?: string }) {
  const [showPassword, setShowPassword] = useState(false)
  const [state, action, pending] = useActionState<SignInState, FormData>(signIn, {})
  return <AuthShell icon={<LockKeyhole className="size-5" />} title="Welcome back" subtitle="Sign in to pick up right where you left off." footer={<>Don&apos;t have an account? Link Vault is invite-only. Ask a friend for an invite link.</>}>
    <form action={action} className="flex flex-col gap-4">
      {next && <input type="hidden" name="next" value={next} />}
      <label className="flex flex-col gap-2 text-xs font-medium">Email address<span className="relative"><Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input name="email" type="email" autoComplete="email" required defaultValue={state.email} placeholder="you@example.com" className={`${authInputClass} pl-9`} /></span></label>
      <label className="flex flex-col gap-2 text-xs font-medium">Password<span className="relative"><LockKeyhole className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required placeholder="Enter your password" className={`${authInputClass} pl-9 pr-10`} /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></span></label>
      <Link href="/forgot-password" className="-mt-2 self-end text-[11px] font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-300">Forgot password?</Link>
      {state.error && <p role="alert" className={authErrorClass}>{state.error}</p>}
      <Button type="submit" disabled={pending} className="mt-1 h-10 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">{pending ? "Signing in…" : "Sign in"}<ArrowRight data-icon="inline-end" /></Button>
    </form>
  </AuthShell>
}
