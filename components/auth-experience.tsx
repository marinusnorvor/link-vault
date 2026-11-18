"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Eye, EyeOff, Link2, LockKeyhole, Mail, ShieldCheck, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { signIn, type SignInState } from "@/app/login/actions"

export function AuthExperience({ mode }: { mode: "login" | "invite" }) {
  const [showPassword, setShowPassword] = useState(false)
  // Invite mode is still the v0 mock until Milestone 7.
  const [complete, setComplete] = useState(false)
  const [signInState, signInAction, signingIn] = useActionState<SignInState, FormData>(signIn, {})
  const invited = mode === "invite"
  const submit = (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); setComplete(true) }

  return <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f8f8fc] px-5 py-10 text-slate-900 dark:bg-[#10121a] dark:text-slate-100 sm:px-8">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden"><div className="absolute -left-32 -top-40 size-[440px] rounded-full bg-indigo-200/40 blur-[100px] dark:bg-indigo-800/15" /><div className="absolute -bottom-52 -right-24 size-[500px] rounded-full bg-violet-100/70 blur-[110px] dark:bg-violet-900/15" /></div>
    <div className="relative grid w-full max-w-[980px] overflow-hidden rounded-[26px] border border-white/70 bg-white/85 shadow-[0_30px_100px_-45px_rgba(40,40,80,0.3)] backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/70 md:grid-cols-[0.9fr_1.1fr]">
      <section className="hidden flex-col justify-between bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 p-9 text-white md:flex lg:p-12">
        <Link href="/" className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-white/15"><Link2 className="size-5" /></span><span className="text-base font-semibold tracking-[-0.03em]">link vault</span></Link>
        <div className="py-12"><div className="mb-5 flex size-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10"><BookOpen className="size-5" /></div><h1 className="max-w-sm text-[32px] font-semibold leading-tight tracking-[-0.04em]">A calmer place for everything you mean to come back to.</h1><p className="mt-4 max-w-sm text-sm leading-relaxed text-indigo-100/85">Save the ideas, tools, and opportunities that matter. Find them when you need them.</p><div className="mt-8 flex items-center gap-2 text-xs text-indigo-100"><span className="flex -space-x-2"><span className="flex size-7 items-center justify-center rounded-full border-2 border-indigo-700 bg-amber-200 text-[9px] font-semibold text-amber-900">MP</span><span className="flex size-7 items-center justify-center rounded-full border-2 border-indigo-700 bg-sky-200 text-[9px] font-semibold text-sky-900">TM</span><span className="flex size-7 items-center justify-center rounded-full border-2 border-indigo-700 bg-emerald-200 text-[9px] font-semibold text-emerald-900">PS</span></span><span>Made for curious minds</span></div></div>
        <div className="flex items-center gap-2 text-[11px] text-indigo-100/70"><ShieldCheck className="size-4" />Your ideas stay yours.</div>
      </section>
      <section className="px-6 py-8 sm:px-10 sm:py-11 lg:px-12 lg:py-12">
        {invited && <Link href="/" className="mb-9 inline-flex items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white md:mb-11"><ArrowLeft className="size-3.5" />Back to Link Vault</Link>}
        <div className="mb-7 flex items-center gap-3 md:hidden"><span className="flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-white"><Link2 className="size-5" /></span><span className="text-base font-semibold tracking-[-0.03em]">link vault</span></div>
        <div className="mb-7"><span className="mb-4 flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">{invited ? <Sparkles className="size-5" /> : <LockKeyhole className="size-5" />}</span><h2 className="text-2xl font-semibold tracking-[-0.04em]">{complete ? (invited ? "You’re all set." : "Welcome back.") : (invited ? "You’ve been invited" : "Welcome back")}</h2><p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{complete ? (invited ? "Your invite is ready. Head to your sign in to explore your new space." : "Your Link Vault demo is ready to explore.") : (invited ? "A friend saved a little space for you. Create an account to join them." : "Sign in to pick up right where you left off.")}</p></div>
        {complete ? <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"><CheckCircle2 className="mb-2 size-5" />This is a front-end prototype. Your form was not sent to a server.<Link href={invited ? "/login" : "/"} className="mt-4 flex h-10 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white transition hover:bg-indigo-700">{invited ? "Go to sign in" : "Explore the demo"}<ArrowRight className="size-4" /></Link></div> : <form onSubmit={invited ? submit : undefined} action={invited ? undefined : signInAction} className="flex flex-col gap-4">
          {invited && <label className="flex flex-col gap-2 text-xs font-medium">Your name<Input autoComplete="name" required placeholder="Jordan Lee" className="h-10 bg-background" /></label>}
          <label className="flex flex-col gap-2 text-xs font-medium">Email address<span className="relative"><Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input name="email" type="email" autoComplete="email" required defaultValue={invited ? undefined : signInState.email} placeholder="you@example.com" className="h-10 bg-background pl-9" /></span></label>
          <label className="flex flex-col gap-2 text-xs font-medium">Password<span className="relative"><LockKeyhole className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input name="password" type={showPassword ? "text" : "password"} autoComplete={invited ? "new-password" : "current-password"} minLength={invited ? 8 : undefined} required placeholder={invited ? "Create a password" : "Enter your password"} className="h-10 bg-background pl-9 pr-10" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></span></label>
          {!invited && <Link href="/forgot-password" className="-mt-2 self-end text-[11px] font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-300">Forgot password?</Link>}
          {!invited && signInState.error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">{signInState.error}</p>}
          <Button type="submit" disabled={!invited && signingIn} className="mt-1 h-10 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">{invited ? "Create account" : signingIn ? "Signing in…" : "Sign in"}<ArrowRight data-icon="inline-end" /></Button>
          <p className="mt-1 text-center text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">By continuing, you agree to our <a href="#terms" className="font-medium text-slate-700 underline underline-offset-2 dark:text-slate-300">Terms</a> and <a href="#privacy" className="font-medium text-slate-700 underline underline-offset-2 dark:text-slate-300">Privacy Policy</a>.</p>
        </form>}
        {!complete && <div className="mt-7 border-t border-slate-200/80 pt-5 text-center text-xs text-slate-500 dark:border-slate-800">{invited ? <>Already have an account? <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-300">Sign in</Link></> : <>Don&apos;t have an account? Link Vault is invite-only. Ask a friend for an invite link.</>}</div>}
        {invited && <p className="mt-7 text-center text-[10px] text-slate-400">A demo of Link Vault — a prototype, not a live account service.</p>}
      </section>
    </div>
  </main>
}
