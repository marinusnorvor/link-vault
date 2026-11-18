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
| 20 | `agentRules: false` in `next.config.mjs`, and `AGENTS.md`, `CLAUDE.md` and `.claude/` are git-ignored. 2026-11-18. | Owner keeps assistant-related files out of the repository. |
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
