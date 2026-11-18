import type { ReactNode } from "react"
import Link from "next/link"
import { BookOpen, Link2, ShieldCheck } from "lucide-react"

// The two-panel frame shared by the sign-in, password reset and invite pages (v0 design).
export function AuthShell({ icon, title, subtitle, back, children, footer }: { icon: ReactNode; title: string; subtitle: string; back?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f8f8fc] px-5 py-10 text-slate-900 dark:bg-[#10121a] dark:text-slate-100 sm:px-8">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden"><div className="absolute -left-32 -top-40 size-[440px] rounded-full bg-indigo-200/40 blur-[100px] dark:bg-indigo-800/15" /><div className="absolute -bottom-52 -right-24 size-[500px] rounded-full bg-violet-100/70 blur-[110px] dark:bg-violet-900/15" /></div>
    <div className="relative grid w-full max-w-[980px] overflow-hidden rounded-[26px] border border-white/70 bg-white/85 shadow-[0_30px_100px_-45px_rgba(40,40,80,0.3)] backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/70 md:grid-cols-[0.9fr_1.1fr]">
      <section className="hidden flex-col justify-between bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 p-9 text-white md:flex lg:p-12">
        <Link href="/" className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-xl bg-white/15"><Link2 className="size-5" /></span><span className="text-base font-semibold tracking-[-0.03em]">link vault</span></Link>
        <div className="py-12"><div className="mb-5 flex size-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10"><BookOpen className="size-5" /></div><h1 className="max-w-sm text-[32px] font-semibold leading-tight tracking-[-0.04em]">A calmer place for everything you mean to come back to.</h1><p className="mt-4 max-w-sm text-sm leading-relaxed text-indigo-100/85">Save the ideas, tools, and opportunities that matter. Find them when you need them.</p></div>
        <div className="flex items-center gap-2 text-[11px] text-indigo-100/70"><ShieldCheck className="size-4" />Your ideas stay yours.</div>
      </section>
      <section className="px-6 py-8 sm:px-10 sm:py-11 lg:px-12 lg:py-12">
        {back}
        <div className="mb-7 flex items-center gap-3 md:hidden"><span className="flex size-9 items-center justify-center rounded-xl bg-indigo-600 text-white"><Link2 className="size-5" /></span><span className="text-base font-semibold tracking-[-0.03em]">link vault</span></div>
        <div className="mb-7"><span className="mb-4 flex size-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">{icon}</span><h2 className="text-2xl font-semibold tracking-[-0.04em]">{title}</h2><p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{subtitle}</p></div>
        {children}
        {footer && <div className="mt-7 border-t border-slate-200/80 pt-5 text-center text-xs text-slate-500 dark:border-slate-800">{footer}</div>}
      </section>
    </div>
  </main>
}

export const authInputClass = "h-10 bg-background"
export const authErrorClass = "rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
export const authNoticeClass = "rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
