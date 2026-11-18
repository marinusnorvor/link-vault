// Shown while the library loads from the database.
export default function Loading() {
  return <div className="flex min-h-screen bg-background" aria-busy="true" aria-label="Loading your library">
    <aside className="hidden w-[246px] shrink-0 border-r border-border/70 bg-card/60 md:block" />
    <main className="mx-auto w-full max-w-[1440px] px-5 pb-10 pt-8 sm:px-8 lg:px-10">
      <div className="mb-7 h-9 w-56 animate-pulse rounded-lg bg-muted" />
      <div className="mb-5 flex gap-2">{Array.from({ length: 6 }, (_, index) => <div key={index} className="h-8 w-20 animate-pulse rounded-full bg-muted" />)}</div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{Array.from({ length: 8 }, (_, index) => <div key={index} className="overflow-hidden rounded-xl border border-border/75 bg-card"><div className="h-44 animate-pulse bg-muted" /><div className="flex flex-col gap-2 p-4"><div className="h-3 w-24 animate-pulse rounded bg-muted" /><div className="h-4 w-full animate-pulse rounded bg-muted" /><div className="h-4 w-2/3 animate-pulse rounded bg-muted" /></div></div>)}</div>
    </main>
  </div>
}
