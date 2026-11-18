# Decisions

Settled decisions. Do not reopen without asking the owner. Add new decisions at the bottom with the date and a short reason.

| # | Decision | Reason |
|---|---|---|
| 1 | The web app is the product; the extension is only a connector (quick save, quick view). | Keeps the app fully usable without the extension, and the extension small. |
| 2 | Invite-only signup. Supabase open signup is disabled. Invites are single-use, expire in 7 days, and are stored hashed. | Private tool for the owner and trusted friends. |
| 3 | The first user (owner) is created manually in the Supabase dashboard. | Simplest bootstrap with signup closed. |
| 4 | Next.js + Supabase, no separate backend server. | Fewer moving parts to build and host. |
| 5 | Items and Applications are separate tables. An opportunity can exist as a saved item with no application. | Matches the product flow: found, then start applying. |
| 6 | `organization` is stored once, on items. | Avoids the duplicated title and organization in the v0 mock types. |
| 7 | Shares carry a snapshot (jsonb). Accepting creates the recipient's own separate item. | The recipient never needs read access to the sender's rows, so RLS stays simple. Deleting one copy never breaks the other. |
| 8 | The sender's note is only shared if the sender explicitly includes it. | Notes are private by default. |
| 9 | Reminders are optional, one per item, delivered by email first. Stored in UTC, entered in the user's profile timezone. | Simple and reliable first version. |
| 10 | No autofill on external application sites. "Profile & answers" is a copy-from list. | Autofill is fragile across sites. |
| 11 | No native mobile app. The web layout stays responsive. | Scope. |
| 12 | Chrome and Edge only (Manifest V3) for now. | Scope. |
| 13 | Tables and migrations are added milestone by milestone, not all at once. | Smaller reviews; each migration is understood before it is applied. |
| 14 | The extension reads page metadata from the page in the browser; the server fetcher is used by the web app's "Add link". | Works on pages behind a login, and avoids server fetches for the extension. |
| 15 | Build milestone by milestone, stopping after each for the owner to test. | Catches mistakes early, especially in security-sensitive parts. |
| 16 | `/` shows the web app. The extension popup preview moves to `/extension-preview`. | The v0 export wired the popup to `/` by mistake. |
| 17 | Database follows the model in ARCHITECTURE.md; UI types are adapted to it, not the other way round. | The database model is the source of truth. |
| 18 | npm is the package manager (pnpm files removed). 2026-11-18. | Matches the docs; mixing package managers causes confusion. |
| 19 | ESLint with eslint-config-next (core-web-vitals + typescript) at default rules; lint passes when it has 0 errors. Known warnings: `<img>` (images come from arbitrary sites) and one `useMemo` deps warning in `LinkVaultApp` (rewritten in Milestone 2). 2026-11-18. | `next lint` no longer exists in Next 16; defaults keep config simple. |
| 20 | `agentRules: false` in `next.config.mjs`, so `next dev` does not generate a project notes file. The owner's local project notes and tool settings are excluded from the repository. 2026-11-18. | Owner keeps local working files out of the repository. |
| 21 | `npm audit --force` is not used; advisories are noted instead. 2026-11-18. | Forced fixes can make breaking upgrades. |
| 22 | Migrations are applied with the Supabase CLI (`npx supabase db push`, CLI pinned as a dev dependency) after the owner approves the SQL. The owner runs `supabase login` and `supabase link`. 2026-11-18. | The CLI records which migrations have run. |
| 23 | "Forgot password" stays hidden until Milestone 6 and is then built on Resend. 2026-11-18. | Supabase's built-in email is heavily rate-limited. |
| 24 | RLS tests run only via `npm run test:rls`, refuse to run unless the URL matches `SUPABASE_TEST_PROJECT_REF`, and create and delete only `rls-test-<16 hex>@example.com` users; `npm run test:rls:cleanup` removes leftovers. `npm test` stays offline. 2026-11-18. | Tests run against the owner's real project, so they must not touch real users. |
| 25 | Route guard lives in `proxy.ts` (Next.js 16's name for middleware). Public paths are `/login` and `/invite/*`; `/extension-preview` requires sign-in. 2026-11-18. | Next 16 renamed middleware; the popup preview shows app UI and has no reason to be public. |
| 26 | `profiles.email` is not editable through the API (column grants); a trigger keeps it equal to the login email. Usernames are 3-30 characters of `a-z`, `0-9`, `_`. 2026-11-18. | Sharing looks users up by exact email, so a user must not be able to claim someone else's email. |
| 27 | Display name is edited in Settings, Account (trimmed, at most 100 characters, empty clears it); "Edit profile" on the Profile page opens that field. Username editing waits until Milestone 7. 2026-11-18. | No non-working placeholders; usernames only matter once sharing exists. |
| 28 | My applications keeps the board view (grouped by status) next to the table view. 2026-11-18. | Owner's choice at the start of the run (ROADMAP asked). |
| 29 | Accepting a share whose URL is already in the recipient's library leaves their item unchanged, marks the share accepted, and links to the existing item ("Already in your library"). 2026-11-18. | Items are unique per user and normalized URL; nothing of the recipient's is overwritten. |
| 30 | Approved additions to the data model: a `rate_limits` table with a database function for per-user rate limits (Milestone 3), and `profiles.email_reminders boolean default true` (Milestone 6). 2026-11-18. | Serverless memory is not reliable for rate limits; the reminder toggle needs to be stored. |
| 31 | Settings: the v0 notification toggles are removed (one real "email me my review reminders" toggle comes in Milestone 6). "Default library view" stays and is remembered per browser (localStorage). 2026-11-18. | Only features in PRODUCT.md; the view preference does not need the database. |
| 32 | Site icons are loaded from the site's own `/favicon.ico`, not from a third-party favicon service; images use `referrerPolicy="no-referrer"`. 2026-11-18. | A favicon service would learn every site in the user's library. |
| 33 | Publication dates are entered as a year, year-month or full date and stored as a `date` (missing parts become 01). A stored 1 January is shown as just the year when editing. 2026-11-18. | The data model has `published_on date`; most citations only have a year. |
| 34 | Authors are entered separated by semicolons (APA names contain commas). 2026-11-18. | "Smith, J.; Doe, A." splits unambiguously. |
| 35 | Item edits send the whole item (`updateItem`); tags are replaced atomically by the `set_item_tags` database function, which runs as the user so RLS applies. 2026-11-18. | One validated write path; no partial tag states. |
| 36 | Reminder fields are hidden until Milestone 6 instead of showing controls that do nothing. 2026-11-18. | No fake behavior in real code paths. |
| 37 | The metadata fetcher only connects to ports 80 and 443, and refuses a hostname if ANY of its DNS answers is internal. 2026-11-18. | Smaller attack surface; a mixed DNS answer cannot reach internal services. |
| 38 | `/api/*` routes are not redirected by the route guard; each checks the user and answers 401 JSON. 2026-11-18. | An API returning an HTML login page breaks clients (the web app and later the extension). |
| 39 | Crossref lookups send no contact email (no "polite pool"). 2026-11-18. | Do not share the user's details with outside services. |
| 40 | APA author names: "Family, Given" and "Given Family" become "Family, I."; names with group words (Organization, University, Lab, ...) or of one or more than four words are kept as written. 2026-11-18. | Group authors must not be turned into initials; the heuristic covers common cases and the field stays editable. |
| 41 | Application deadlines are picked as a date and stored as 23:59 on that date in the user's profile timezone; overdue and "due within 7 days" are counted in that timezone. 2026-11-18. | The column is `timestamptz`; the user thinks in calendar days where they live. |
| 42 | "Active" applications are those with status preparing, applied or interview. 2026-11-18. | Offer and rejected are final outcomes. |
| 43 | Only items of type Opportunity can have an application; "Start application" is offered on the Opportunities page and on an opportunity's own page. 2026-11-18. | Matches the product flow (save, then start applying). |
| 44 | The extension is built with plain Vite from `extension/`, using the root project's dependencies (no WXT, no separate package.json). 2026-11-18. | One popup and one injected function do not need a framework; sharing one React copy lets the popup reuse the app's components. |
| 45 | The extension saves and lists through the app's `/api/extension/*` routes with the user's access token (Bearer); it signs in directly with Supabase Auth. 2026-11-18. | Server-side zod validation for every save and host access limited to the app origin, as ARCHITECTURE.md asks; RLS still applies. |
| 46 | Extension config comes from the repository's `NEXT_PUBLIC_*` variables at build time (`envPrefix: "NEXT_PUBLIC_"`). 2026-11-18. | No second config file for the owner; the prefix filter makes it impossible to bundle the secret key. |
| 47 | Design tokens live in `app/theme.css`; `app/globals.css` adds only the Inter web font. The popup imports `theme.css` and uses the system font. 2026-11-18. | The popup should not contact Google every time it opens. |
| 48 | `/?item=<id>` opens that item in the web app ("Open in app" from the extension). 2026-11-18. | A direct link from the popup to the saved item. |
| 49 | Reminders are scheduled with Supabase Cron: `pg_cron` runs every 5 minutes and calls `POST /api/cron/reminders` through `pg_net`, with the URL and `CRON_SECRET` stored in Supabase Vault. 2026-11-18. | Vercel Hobby cron is limited to once a day (±59 min); pg_cron and pg_net are available on the owner's free project; no second codebase (Edge Function) needed. |
| 50 | Each reminder email carries a Resend idempotency key; a claim is released for retry only on 429, 5xx or network errors. Reminders more than a day overdue are not retried. 2026-11-18. | Claim-then-send prevents double sends between runs; the key prevents a double send if a retry follows an unclear failure. |
| 51 | Password reset emails go through Resend, using a recovery token from the Supabase admin API; the cooldown timestamp lives in the user's `app_metadata` (admin-only). 2026-11-18. | Supabase's built-in email is rate-limited; no extra table needed. |
| 52 | Reminder times must be in the future (one minute of slack) and within five years. 2026-11-18. | Prevents reminders that would never be sent or would fire at once by mistake. |
| 53 | Invite tokens are 32 random bytes (base64url); only the SHA-256 hex is stored. Redemption uses server-only SQL functions (`claim_invite`, `release_invite`, `complete_invite`). 2026-11-18. | One atomic statement decides simultaneous redemptions, and the steps are testable. |
| 54 | A user can have at most 20 open (unused, unexpired) invites. 2026-11-18. | Limits abuse of a stolen session; invites are cheap to revoke and recreate. |
| 55 | Shared links show the other person's display name (or email if none). Snapshots carry no tags; the recipient tags their own copy. 2026-11-18. | Users cannot read each other's profiles, so names come from server code; tags are personal. |
| 56 | The share lookup accepts a full email or a username (3-30 of a-z, 0-9, _, optional leading @) and is limited to 20 lookups per minute. 2026-11-18. | Exact match only, as ARCHITECTURE.md asks; the limit slows down probing which emails have accounts. |
| 57 | `/extension-preview` and the v0 popup component are removed now that the real popup lives in `extension/` (replaces decision 16's preview page). 2026-11-18. | No mock data may remain; the extension is the real popup. |
| 58 | CSV export is a server route (`GET /api/export`) instead of the v0 in-browser export. 2026-11-18. | Matches ARCHITECTURE.md; includes data the page does not load (application status, deadlines) and applies formula-injection protection in one place. |
| 59 | `@vercel/analytics` (from the v0 template) stays installed but only reports if the owner enables Web Analytics in Vercel; it is off by default. 2026-11-18. | Not in the docs; left for the owner to decide rather than silently removed or enabled. |
