import type { Metadata } from "next"
import type { ReactNode } from "react"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowDownToLine, ArrowLeft, BookmarkPlus, CircleHelp, Puzzle, RefreshCw, Sparkles, Wrench } from "lucide-react"
import { BookmarkletButton } from "@/components/bookmarklet-button"
import { BrandMark } from "@/components/brand-mark"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getCurrentProfile } from "@/lib/profile"
import release from "@/public/downloads/link-vault-extension.json"

export const metadata: Metadata = { title: "Get the extension · Link Vault" }

// release is written by `npm run ext:package`. The version in the query string makes every
// release a new address, so a browser or CDN cache can never hand out an older zip.
const DOWNLOAD_URL = `/downloads/link-vault-extension.zip?v=${encodeURIComponent(release.version)}`
const SIZE = `${Math.max(1, Math.round(release.size / 1024))} kB`

const BROWSERS = [
  {
    id: "chrome",
    name: "Chrome",
    page: "chrome://extensions",
    developerMode: "Turn on Developer mode with the switch in the top right corner.",
    pin: "Click the puzzle-piece icon next to the address bar, then the pin next to Link Vault.",
  },
  {
    id: "edge",
    name: "Edge",
    page: "edge://extensions",
    developerMode: "Turn on Developer mode with the switch in the left sidebar (in a narrow window, open the menu at the top left first).",
    pin: "Click the puzzle-piece icon next to the address bar, then the eye icon next to Link Vault (Show in toolbar).",
  },
] as const

const TROUBLESHOOTING: [string, ReactNode][] = [
  ["“Manifest file is missing or unreadable”", <>You chose the wrong folder. Unzipping sometimes creates a folder inside a folder: open them until you see <Code>manifest.json</Code>, and choose that folder in Load unpacked.</>],
  ["Load unpacked does not accept the zip", <>The browser needs the unzipped folder, not the <Code>.zip</Code> file. Extract it first (step 1).</>],
  ["The extension disappeared or shows an error after a while", <>Its folder was deleted, moved or renamed, often by cleaning up Downloads. Unzip the download again into a permanent folder and use Load unpacked once more. Remove the broken Link Vault card if it is still listed.</>],
  ["There is no Load unpacked button", <>Developer mode is off. Turn it on (step 3). On a work or school computer, your organization may block it.</>],
  ["The button is not in the toolbar", <>It is installed but not pinned. See step 5.</>],
  ["The popup says it cannot reach Link Vault", <>Check your internet connection. If it keeps happening, sign out in the popup, sign in again, and make sure you have the newest version.</>],
]

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return <li className="flex gap-3.5"><span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200">{number}</span><div className="min-w-0 pt-0.5"><p className="text-sm font-medium">{title}</p><div className="mt-1 text-xs leading-relaxed text-muted-foreground">{children}</div></div></li>
}

function Code({ children }: { children: ReactNode }) {
  return <code className="break-all rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">{children}</code>
}

function SectionIcon({ children }: { children: ReactNode }) {
  return <div className="mb-1 flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">{children}</div>
}

const cardClass = "border-border/75 shadow-sm shadow-slate-900/[0.02]"

// "Get the extension": download and install the browser button without a web store.
// `?welcome=1` is where new users land right after signing up with an invite.
export default async function ExtensionPage({ searchParams }: { searchParams: Promise<{ welcome?: string | string[] }> }) {
  const profile = await getCurrentProfile()
  if (!profile) redirect("/login")
  const welcome = (await searchParams).welcome === "1"
  const name = profile.displayName?.trim()

  return <div className="min-h-screen bg-background text-foreground">
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3" aria-label="Link Vault home"><BrandMark size={32} className="rounded-lg" /><span className="text-[15px] font-semibold tracking-[-0.03em]">link vault</span></Link>
        {!welcome && <Link href="/" className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"><ArrowLeft className="size-3.5" />Back to library</Link>}
      </div>
    </header>

    <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 pb-16 pt-8 sm:px-6">
      {welcome && <section className="rounded-2xl border border-indigo-200/70 bg-indigo-50/70 p-5 dark:border-indigo-900/60 dark:bg-indigo-950/30 sm:p-6">
        <p className="flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300"><Sparkles className="size-4" />Your account is ready</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.04em]">Welcome to Link Vault{name ? `, ${name}` : ""}</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">One more step makes saving effortless: add the Link Vault button to your browser. It takes about two minutes, and you can always come back to this page from Settings.</p>
        <Link href="/" className="mt-4 inline-flex text-sm font-semibold text-indigo-600 hover:text-indigo-700 hover:underline dark:text-indigo-300">Skip for now, go to my library</Link>
      </section>}

      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Browser extension</p>
        {welcome ? <h2 className="mt-1 text-xl font-semibold tracking-[-0.03em]">Get the extension</h2> : <h1 className="mt-1 text-2xl font-semibold tracking-[-0.04em]">Get the extension</h1>}
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">Save the page you are on with one click, and search your library from the toolbar. Works in Chrome and Edge on a computer. You install it straight from this page, not from a web store.</p>
      </div>

      <Card className={cardClass}>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><BrandMark size={44} className="rounded-xl" /><div><p className="text-sm font-semibold">Link Vault for Chrome and Edge</p><p className="mt-0.5 text-xs text-muted-foreground">Version {release.version} · zip file, {SIZE}</p></div></div>
          <a href={DOWNLOAD_URL} download="link-vault-extension.zip" className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm shadow-indigo-600/15 transition hover:bg-indigo-700"><ArrowDownToLine className="size-4" />Download</a>
        </CardContent>
      </Card>

      <Card className={cardClass}>
        <CardHeader><SectionIcon><Puzzle className="size-4" /></SectionIcon><CardTitle className="text-base">Install it</CardTitle><CardDescription>Pick your browser. You only do this once.</CardDescription></CardHeader>
        <CardContent>
          <Tabs defaultValue="chrome" className="w-full">
            <TabsList className="mb-4 h-9 rounded-lg">{BROWSERS.map((browser) => <TabsTrigger key={browser.id} value={browser.id} className="rounded-md px-4">{browser.name}</TabsTrigger>)}</TabsList>
            {BROWSERS.map((browser) => <TabsContent key={browser.id} value={browser.id}>
              <ol className="flex flex-col gap-4">
                <Step number={1} title="Unzip it into a permanent folder">Open your Downloads folder, right-click <Code>link-vault-extension.zip</Code> and choose <strong>Extract All</strong> (on a Mac, double-click it). Move the folder you get somewhere you will keep it, for example <Code>Documents\Link Vault extension</Code>. {browser.name} runs the extension from this folder, so do not delete it, and do not leave it in a Downloads folder you clean out.</Step>
                <Step number={2} title="Open the extensions page">Type <Code>{browser.page}</Code> into the address bar and press Enter. Websites are not allowed to link to this page, so it has to be typed.</Step>
                <Step number={3} title="Turn on Developer mode">{browser.developerMode} It lets you add extensions from a folder, like this one.</Step>
                <Step number={4} title="Click Load unpacked">Choose the folder from step 1: the one that directly contains <Code>manifest.json</Code>. Link Vault now appears in the list.</Step>
                <Step number={5} title="Pin the button">{browser.pin}</Step>
                <Step number={6} title="Sign in">Click the Link Vault button and sign in with the same email and password you use here.</Step>
              </ol>
            </TabsContent>)}
          </Tabs>
          <p className="mt-5 border-t border-border/70 pt-4 text-xs leading-relaxed text-muted-foreground">Your browser may now and then remind you that a developer-mode extension is installed. That is expected for extensions installed this way; keep it on.</p>
        </CardContent>
      </Card>

      <Card className={cardClass}>
        <CardHeader><SectionIcon><RefreshCw className="size-4" /></SectionIcon><CardTitle className="text-base">How to update</CardTitle><CardDescription>This page always offers the newest version. Compare it with the version on the Link Vault card on your extensions page.</CardDescription></CardHeader>
        <CardContent>
          <ol className="flex flex-col gap-4">
            <Step number={1} title="Download the new zip">Use the Download button above and unzip it.</Step>
            <Step number={2} title="Replace the files in your existing folder">Delete everything inside the folder you chose when installing, then copy the new files in. Keep the same folder: that way you stay signed in and keep your pinned button.</Step>
            <Step number={3} title="Reload">On the extensions page, click the reload arrow on the Link Vault card. The card now shows the new version.</Step>
          </ol>
        </CardContent>
      </Card>

      <Card className={cardClass}>
        <CardHeader><SectionIcon><BookmarkPlus className="size-4" /></SectionIcon><CardTitle className="text-base">No install: a bookmark instead</CardTitle><CardDescription>Can&apos;t install extensions on this computer? A “Save to Link Vault” bookmark does the basics, and also works in other desktop browsers.</CardDescription></CardHeader>
        <CardContent>
          <ol className="mb-5 flex flex-col gap-4">
            <Step number={1} title="Show the bookmarks bar">Press <Code>Ctrl+Shift+B</Code> (<Code>Cmd+Shift+B</Code> on a Mac).</Step>
            <Step number={2} title="Drag the button below onto the bookmarks bar">Or copy the code and create a bookmark by hand with the code as its address.</Step>
            <Step number={3} title="Click it on any page you want to keep">Link Vault opens in a new tab with the Add link dialog filled in. Check the details and click Save. If you are signed out, you sign in first and the dialog opens right after.</Step>
          </ol>
          <BookmarkletButton />
          <p className="mt-5 border-t border-border/70 pt-4 text-xs leading-relaxed text-muted-foreground">Honest note: a few sites with strict security settings block bookmarks like this one, so clicking it there does nothing. The extension works on those sites too and is the more reliable choice when you can install it.</p>
        </CardContent>
      </Card>

      <Card className={cardClass}>
        <CardHeader><SectionIcon><Wrench className="size-4" /></SectionIcon><CardTitle className="text-base">Troubleshooting</CardTitle></CardHeader>
        <CardContent className="flex flex-col divide-y divide-border/70">
          {TROUBLESHOOTING.map(([problem, fix]) => <div key={problem} className="flex gap-3 py-3.5 first:pt-0 last:pb-0"><CircleHelp aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><div><p className="text-sm font-medium">{problem}</p><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{fix}</p></div></div>)}
        </CardContent>
      </Card>
    </main>
  </div>
}
