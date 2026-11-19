# Roadmap

Work milestone by milestone. Stop at the end of each milestone, tell the owner how to test it, and wait for the go-ahead. Tick items as they are done and add short notes where reality differed from the plan.

**Current milestone: 8**

## Milestone 0: Housekeeping and routing

Goal: a clean, committed starting point where `/` shows the real app.

- [x] `git init` and first commit of the v0 export (before any change)
  - Note: committed as two commits (v0 export, then docs/). The owner's local project notes file and tool settings are excluded from the repository by choice.
- [x] Install packages (`npm install`), confirm `npm run dev` works
  - Note: removed pnpm files and `packageManager`. The `components/ui` files imported `cn` from the npm `cn` package; they now import it from `@/lib/utils` and the package was removed. `npm audit` reports 10 ReDoS advisories in build-tool glob libraries (minimatch, picomatch); not fixed with `--force` to avoid breaking upgrades.
- [x] `.gitignore`: keep ignoring `.env*` but allow `.env.example` (`!.env.example`)
- [x] Create `.env.example` with the variable names from ARCHITECTURE.md (no values). Confirm `.env.local` exists and is ignored
  - Note: `.env.local` did not exist; created as an empty copy of `.env.example` for the owner to fill in.
- [x] Turn off `ignoreBuildErrors` in `next.config.mjs`; run type-check and lint; fix or list the errors found (tell the owner the count and nature before fixing a large number)
  - Note: type-check had 0 errors. Added ESLint (eslint-config-next, default rules) and an `npm run lint` script. Lint found 27 problems; the 3 errors and 13 unused imports were fixed with the owner's OK. 11 warnings remain on purpose (10 `<img>`, 1 `useMemo` deps). `npm run build` passes. Also set `agentRules: false` so `next dev` no longer generates a project notes file.
- [x] Fix the root layout title and description (still says "Link Vault Extension")
- [x] Route `/` to the main app (`LinkVaultApp`); move the popup to `/extension-preview`
- [x] Add Vitest and a `npm test` script with one trivial passing test
  - Note: `npm test` runs `vitest run` (single run, exits). First test: `lib/utils.test.ts`.
- [x] Fill in the Commands section in the project notes file with confirmed commands
  - Note: the project notes file is local only, so this change is not in the repository. The same commands are in README.md.

Done when: app runs at `/` with mock data, popup at `/extension-preview`, type-check and lint pass, everything committed.

## Milestone 1: Supabase connection and login

Goal: sign in with the real account; signed-out visitors are redirected.

Prerequisite (owner already did): Supabase project created, open signup disabled, owner user created, URL and publishable key in `.env.local`.

- [x] Install `@supabase/supabase-js` and `@supabase/ssr`; create `lib/supabase/` (browser client, server client, middleware session helper). Admin client with the secret key is server-only and added only when first needed
  - Note: Next.js 16 renamed middleware to `proxy` (`proxy.ts`, same behavior), so the session helper is `lib/supabase/proxy.ts`. Identity on the server is checked with `getClaims()`, which verifies the token.
- [x] Verify the connection with a minimal check and explain what it proves
  - Note: `npm run check:supabase` calls Auth's settings endpoint with the publishable key. Result: connected, email sign-in on, open signup disabled. It proves the URL and key are valid and signup is closed; it does not touch the database.
- [x] Migration 1: `profiles` table with RLS; a database trigger or server step that creates a profile for each new user. Show the SQL to the owner before applying. Make sure the owner's existing user gets a profile row
  - Note: applied with the Supabase CLI (`npx supabase db push --remote`; CLI 3.x targets the local stack without `--remote`). Beyond the plan: column grants stop users editing `email`/`id`, and a second trigger keeps `profiles.email` in sync with the login email. Owner's row confirmed by the backfill.
- [x] Real login page (email and password) using Supabase Auth; logout; error states; remove the demo-only text
  - Note: sign-in and sign-out are server actions in `app/login/actions.ts`, input validated with zod. "Sign out" is in Settings, Account card. The fake "Forgot password?" button is hidden until the owner decides (task below). The invite screen stays the v0 mock until Milestone 7.
- [x] Middleware route guard: signed-out users go to `/login`; signed-in users on `/login` go to `/`
  - Note: implemented as `proxy.ts` (Next 16 name). Public paths: `/login` and `/invite/*`; everything else, including `/extension-preview`, requires sign-in. Rules are in `lib/auth/route-access.ts` with unit tests.
- [x] Replace the hardcoded "Jordan Lee" in the sidebar, header, Profile and Settings with the signed-in user's profile (name, email)
  - Note: `app/page.tsx` loads the profile on the server (`lib/profile.ts`). With no display name set, the email is shown and the header says "Your workspace". Owner added: a "Display name" field in Settings, Account (trimmed, max 100 characters, empty clears it); the Profile page's "Edit profile" button opens it. Username editing waits until Milestone 7.
- [x] Settings: timezone field saved to `profiles.timezone`
  - Note: a "Timezone" row in the Preferences card saves on change through a server action (`app/settings/actions.ts`); the server accepts only names the runtime knows (`lib/timezone.ts`) and stores the canonical spelling.
- [x] "Forgot password" either works (Supabase reset flow) or is removed from the UI for now. Ask the owner which
  - Note: owner chose to keep it hidden for now; it is built in Milestone 6 once Resend handles email.
- [x] Add `supabase/tests/` with the RLS isolation test setup (two test users) and a first test for `profiles`
  - Note: `npm run test:rls` (10 tests for `profiles`) passed against the real project on 2026-11-18; `npm run test:rls:cleanup` found no leftover users.
- [x] Update `docs/ARCHITECTURE.md` if anything changed

Done when: owner can log in and out with the real account; visiting any page signed out redirects to `/login`; profile name appears in the UI; RLS test for `profiles` passes.

## Milestone 2: Library with real data

Goal: replace the WhatsApp habit. Add, view, edit and delete links for real.

- [x] Migration 2: `items`, `tags`, `item_tags` with enums, constraints and RLS. Show the SQL first
  - Note: `20261118130000_items_tags.sql`, applied 2026-11-18. Beyond the doc: users cannot insert `source = 'shared'` or set `shared_from` (server code does that in Milestone 7), cannot change `owner_id`/`source`/`shared_from` on update, links must be http(s), and a `set_item_tags` function (runs as the user, so RLS applies) replaces an item's tags in one transaction. DB types are generated into `lib/database.types.ts` (`npm run db:types`).
- [x] Types matching the database in `lib/types.ts`; adapt UI components to them
  - Note: `lib/types.ts` maps the generated `lib/database.types.ts` rows to camelCase `Item`. Input validation lives in `lib/items/schema.ts`, shared by forms and server actions.
- [x] Library list from the database (grid and list views), with loading, empty and error states
  - Note: `app/page.tsx` loads items on the server (`lib/items/queries.ts`); `app/loading.tsx` and `app/error.tsx` are the loading and error states.
- [x] Add link (manual): URL, title, description, image URL, type, organization, note, tags, favorite. Duplicate check on normalized URL, with a friendly "already saved" response
  - Note: One dialog for add and edit (`ItemFormDialog`). Duplicates are caught by the database's unique constraint; the message links to the existing item. Normalization rules: `lib/url/normalize.ts`.
- [x] Item detail page; edit; delete with confirmation
  - Note: Note, tags and citation fields save when the field loses focus; "Edit details" opens the full form. Every save sends the whole item through `updateItem`.
- [x] Favorites toggle, and the Favorites view
- [x] Search and filters (type, tag, favorites), and sorting. Server-side or client-side is fine at this size; keep it simple
  - Note: Client-side. The "Has reminder" filter and "Reminder date" sort come back in Milestone 6 with reminders.
- [x] Image fallback placeholder everywhere an image is shown (library cards, detail page, popup preview)
  - Note: `components/link-vault/item-image.tsx`: colored tile with the first letter, also used when an image fails to load. Site icons load from the site's own `/favicon.ico` instead of Google's favicon service. The popup preview gets it in Milestone 5, when the popup is rebuilt.
- [x] Remove mock data for links; keep mock data for later milestones' screens only until they are built
  - Note: Mock links remain only for the `/extension-preview` popup (Milestone 5). Opportunities, applications, sharing, invites and profile answers stay mock until their milestones.
- [x] RLS tests for `items`, `tags`, `item_tags`
  - Note: `supabase/tests/items.rls.test.ts`, 19 tests, passing.

Done when: owner can save, find, edit and delete real links; data survives refresh; RLS tests pass; the owner has used it for a day.

## Milestone 3: Automatic metadata and citations

Goal: paste a link and see it fill itself in.

- [x] `lib/metadata/`: SSRF guard with unit tests (private IPs, redirects to private IPs, non-http schemes, huge responses, timeouts)
  - Note: `address.ts` (blocklist) and `safe-fetch.ts` (DNS answer pinned to the connection, every hop re-checked, ports 80/443 only, gzip bombs counted after decompression). 31 tests, most against a real local HTTP server; also checked by hand against live HTTPS sites.
- [x] Parsers: citation meta tags, JSON-LD, Open Graph, Twitter, Dublin Core, fallbacks; unit tests with saved HTML samples
  - Note: Samples in `lib/metadata/fixtures/` are hand-written (journal article, news article, book, plain page, Dublin Core, hostile page). Also suggests the item type.
- [x] `POST /api/metadata`: requires login, validates input with zod, rate-limited
  - Note: 30 lookups per minute per user via the new `rate_limits` table and `consume_rate_limit()` (decision 30, RLS-tested). Accepts JSON only. The route guard no longer redirects `/api/*`; API routes answer 401 themselves.
- [x] Optional DOI lookup via Crossref, non-fatal on failure
  - Note: Fills only fields the page lacked. No contact email is sent to Crossref.
- [x] Add-link dialog: paste URL, loading state, auto-fill, all fields editable, "Auto-filled from page" note; replace the fake `guessDetails()`
  - Note: Fills only empty fields the user has not typed in; the type is set from the page unless the user picked one.
- [x] Citation fields for Article, Book, Paper; APA formatter in `lib/citation/` with unit tests; Copy citation button
- [x] Item detail shows the formatted citation
  - Note: Italics where APA uses them; a note lists missing fields.

Done when: pasting typical article, paper (with DOI), book and plain pages fills sensible fields; hostile URLs are refused; tests pass.

Suggested point to start using the app daily.

## Milestone 4: Opportunities and applications

Goal: track what the owner is applying for.

- [x] Migration 3: `applications`, `checklist_entries` with RLS. Show the SQL first
  - Note: `20261118150000_applications.sql` (the third migration in the plan, fourth file because of `rate_limits`). Beyond the doc: an application can only reference the user's own item and a checklist entry only the user's own application; checklist changes update the application's `updated_at`. 12 RLS tests.
- [x] Opportunities page: items of type opportunity with no application and `not_applying = false`; actions Start application (dialog: optional deadline, creates the application and an optional starter checklist) and Not applying
  - Note: "Not applying" can be undone from the link's page ("Move back to Opportunities"). Starting an application clears `not_applying`.
- [x] My applications: table view with status, deadline highlighting (overdue red, within 7 days amber), checklist progress, last updated; filters by status; sort by deadline
  - Note: Deadlines are entered as a date and stored as 23:59 that day in the user's profile timezone; days are counted in that timezone (`lib/zoned-time.ts`).
- [x] Optional board view by status (ask the owner at the start of this milestone whether to keep it)
  - Note: Kept (decision 28). Read-only columns by status.
- [x] Application detail: status, deadline, applied date, notes, checklist (add, tick, remove, reorder optional, progress bar), link to the item
  - Note: Reordering was optional and is not built.
- [x] Sidebar counts for Opportunities and active applications
  - Note: Active = preparing, applied or interview.
- [x] RLS tests for both tables

Done when: the full flow works: save opportunity, then start application, track it to a final status.

## Milestone 5: Chrome/Edge extension

Goal: save and view from any page.

- [x] Choose the build tool (WXT or Vite) and explain the choice in a few lines; create `extension/`
  - Note: Plain Vite (decision 44): already installed for Vitest, the extension is one popup plus one injected function, and it reuses the web app's React, UI components and URL normalization without a second dependency tree. `npm run ext:build` writes `extension/dist`.
- [x] Manifest V3 with minimal permissions (see ARCHITECTURE.md)
  - Note: `activeTab`, `scripting`, `storage`; host access only to the app origin. The manifest is generated at build time from `NEXT_PUBLIC_SITE_URL`.
- [x] Popup UI from `components/link-vault-popup.tsx`, with demo-only parts removed (fake current page, preview empty-state button, sign-in toggle)
  - Note: `extension/src/popup.tsx`. Also removed the non-working Help button; "Create an account" became the invite-only note. The `/extension-preview` page still shows the old mock popup and is removed in Milestone 8.
- [x] Sign-in in the popup with the same account; session kept in extension storage; refresh handling
  - Note: Session in `chrome.storage.local`; the token is refreshed on expiry, and a 401 triggers one refresh and then sign-out.
- [x] Save tab: read the current tab's URL and meta tags, show the preview, type, tags, note, optional reminder field (disabled until Milestone 6), Save; "Already saved" detection
  - Note: Meta tags are read with `chrome.scripting` and parsed by the same extractor as the server (`lib/metadata/extract.ts`). Saves go through `POST /api/extension/items` (bearer token, zod, RLS).
- [x] Library tab: recent and searchable items with previews; click opens the link
  - Note: The 200 most recent items, searched and filtered in the popup.
- [x] Instructions for loading the unpacked extension in Chrome and Edge
  - Note: `extension/README.md`.
- [ ] Test: items saved in the extension appear in the web app and vice versa
  - Note: API round trip verified with temporary test users (save, duplicate, lookup, list, isolation between users). Waiting for the owner's browser test.

Done when: owner installs the unpacked extension and uses it on real pages.

## Milestone 6: Reminders

Goal: optional review reminders by email.

- [x] Check current free-tier limits for schedulers and choose Supabase `pg_cron`, an Edge Function, or Vercel Cron; record the choice in DECISIONS.md
  - Note: Vercel Hobby cron runs at most once a day (±59 min), too coarse. Chosen: Supabase Cron (`pg_cron` 1.6.4 and `pg_net` are available on the owner's project) calling `/api/cron/reminders` every 5 minutes (decision 49).
- [x] Migration 4: `reminders` with RLS
  - Note: `20261118160000_reminders.sql`: also adds `profiles.email_reminders` (decision 30), `claim_due_reminders()` / `release_reminder()` (service role only), and the cron job, which reads its URL and secret from Supabase Vault. 12 RLS tests, including simultaneous claims.
- [x] Reminder UI on add and edit (date and time in the user's timezone), the Review later view, bell indicator on cards
  - Note: Also on the link page (set, change, remove; shows when it was sent). Has reminder filter, Reminder date sort and the sidebar count are back.
- [x] Enable the reminder field in the extension
  - Note: Sent with the save; the server converts it with the user's profile timezone. The link is saved even if the reminder is refused.
- [x] Resend setup (sandbox sender is fine at first); email template; `/api/cron/reminders` protected by `CRON_SECRET`; claim-then-send logic so retries never double-send
  - Note: Resend is called with `fetch` (no SDK) and an idempotency key per reminder. A claim is released only when Resend clearly did not accept the email. `npm run reminders:run` triggers one run locally. Resend account setup and the Vault secrets are owner steps (README).
- [x] Settings: toggle for email reminders
  - Note: Settings, Notifications: "Email me my review reminders".
- [x] "Forgot password" on the login page: Supabase reset flow, emails sent through Resend (moved here from Milestone 1)
  - Note: Recovery token from the admin API, emailed through Resend; same answer for unknown emails; 2-minute cooldown per account; token used only on submit.
- [x] Tests for timezone conversion and for the claim logic
  - Note: `lib/zoned-time.test.ts`, `lib/items/reminders.test.ts`, `lib/reminders/process.test.ts`, and the database claim tests in `supabase/tests/reminders.rls.test.ts`.

Done when: a reminder set for 5 minutes ahead arrives by email once.

## Milestone 7: Invites and sharing

Goal: bring in friends and send them links.

- [x] Migration 5: `invites`, `shares` with RLS. Show the SQL first
  - Note: `20261118170000_invites_shares.sql` (applied under the owner's pre-approval). Adds server-only `claim_invite`, `release_invite`, `complete_invite`. Users cannot choose an invite's expiry or un-revoke it; share recipients can only move a share out of pending.
- [x] Settings, Invites: generate link (shown once), list with status, revoke
  - Note: The v0 invite cards on the Profile page were removed; invites live in Settings as the roadmap says. At most 20 open invites per user.
- [x] `/invite/[code]` real flow as described in ARCHITECTURE.md (atomic claim, admin user creation, profile creation, sign-in)
  - Note: Logic in `lib/invites/redeem.ts`. The page only shows the form for a usable invite; the claim happens on submit.
- [x] Tests for invite edge cases: reused, expired, revoked, simultaneous redemption
  - Note: `supabase/tests/invites-shares.rls.test.ts` (5 simultaneous claims, one winner) and `supabase/tests/invite-redeem.rls.test.ts` (real signups with temporary accounts).
- [x] Share dialog: exact lookup by email or username, optional message, include-note option, "invite someone new" for unknown emails
  - Note: Lookup is rate-limited (20 per minute, `user_lookup` bucket) and returns only an id and a display name.
- [x] Shared with me inbox: accept (idempotent copy into recipient's library) or decline; "Sent by you" tab; unread badge
  - Note: Acceptance in `lib/shares/accept.ts`, tested for double clicks and simultaneous accepts; an existing item for the same URL is kept (decision 29).
- [x] RLS tests for shares and invites

Done when: the owner invites a friend, the friend signs up, and a link is shared and accepted between the two accounts.

## Milestone 8: Profile answers, export and polish

- [x] Migration 6: `profile_entries` with RLS
  - Note: `20261118180000_profile_entries.sql` (seventh migration file). 5 RLS tests.
- [x] Profile & answers: add, edit, delete, copy
  - Note: Delete asks for confirmation. Categories: Bio, Education, Essay answers, Other.
- [x] CSV export route with formula-injection protection
  - Note: `GET /api/export`, streamed, read as the user; includes tags, citation fields, application status, deadline and reminder in the user's timezone. Cells starting with = + - @, tab or carriage return get a leading quote (`lib/csv.ts`, `lib/export.ts`).
- [x] Remove all remaining mock data, demo banners and leftover fake text
  - Note: Deleted `lib/mock-data.ts`, the v0 popup component and `/extension-preview` (decision 57). Sidebar invite link and account button go to Settings; the header's unread dot and Ctrl/Cmd+K hint now match real behavior.
- [x] Accessibility and responsive pass (keyboard use, focus states, phone width)
  - Note: Code review without a browser: phone-width search row (search was hidden on phones), skip link, reduced-motion support; icon buttons have labels, form fields have labels, dialogs trap focus. The owner should still try it on a phone.
- [ ] Production deploy on Vercel; set environment variables; configure Supabase auth URLs for the production domain
  - Note: Everything up to deployment is done; the exact steps are in README section 6. Waiting for the owner.
- [x] README with setup, deploy and extension install instructions
  - Note: `README.md` and `extension/README.md`.

Done when: no mock data remains, the app is deployed, and the owner is using it daily.

## Extra: easy extension install and branding (owner request, 2026-11-19)

- [x] Replace the template icons with the Link Vault logo (site icon, Apple touch icon, sidebar and sign-in pages, extension icons and popup header)
  - Note: Decision 60.
- [x] `npm run ext:package`: production build zipped to `public/downloads/link-vault-extension.zip`, with the version from the manifest
  - Note: Also writes `link-vault-extension.json` (version, size, SHA-256) for the page. Zip writer without a new dependency; reproducible output (decision 61).
- [x] Signed-in `/extension` page: Download (with `?v=<version>`), version, install steps for Chrome and Edge, how to update, troubleshooting
- [x] Links from the screen after invite signup (`/extension?welcome=1`), Settings and the empty Library
  - Note: There was no separate screen after invite signup; new users now land on `/extension?welcome=1` (decision 62).
- [x] "Save to Link Vault" bookmarklet with pre-fill that survives the login redirect; http(s) only
  - Note: Adds `/login?next=` handling for every private page (decisions 63 and 64). Verified against a production build with a temporary test user.
- [x] README and docs: release process (change, bump version, `ext:package`, commit the zip, push)
- [ ] Owner: install from `/extension` in Chrome or Edge after deploying, and try the bookmarklet

## Later ideas (not committed)

Shared collections, Firefox and Safari support, browser notifications for reminders, calendar export of deadlines, AI summaries.
