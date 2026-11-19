# Link Vault

A private, invite-only place to keep the links you find while browsing: automatic previews and citations, optional email reminders to review them, an applications tracker for opportunities, reusable profile answers, and sharing between friends. A Chrome/Edge extension saves the page you are on in one click.

- Web app: Next.js (App Router) + TypeScript, Tailwind CSS, shadcn/ui
- Data and sign-in: Supabase (Postgres, Auth, row-level security, Cron)
- Email: Resend
- Hosting: Vercel

Product, architecture and decisions are in [`docs/`](docs/): [PRODUCT](docs/PRODUCT.md), [ARCHITECTURE](docs/ARCHITECTURE.md), [DECISIONS](docs/DECISIONS.md), [ROADMAP](docs/ROADMAP.md).

---

## 1. Local setup

You need Node.js 20 or newer (developed on Node 24) and npm.

```
npm install
cp .env.example .env.local      # then fill in the values (see the table below)
npm run dev                     # http://localhost:3000
```

### Environment variables

Put these in `.env.local` (never committed). `.env.example` lists the names.

| Variable | Where it is used | Secret? | What to put |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser, server, extension | no | Supabase → Project Settings → Data API → Project URL (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | browser, server, extension | no | Supabase → Project Settings → API Keys → publishable key (`sb_publishable_...`) |
| `SUPABASE_SECRET_KEY` | server only | **yes** | Supabase → Project Settings → API Keys → secret key (`sb_secret_...`). Bypasses row-level security; never put it in a `NEXT_PUBLIC_` variable. |
| `NEXT_PUBLIC_SITE_URL` | links in emails, invite links, extension | no | `http://localhost:3000` locally; your production address on Vercel |
| `RESEND_API_KEY` | server only | **yes** | Resend → API Keys (sending access is enough) |
| `EMAIL_FROM` | server only | no | Sender, e.g. `Link Vault <onboarding@resend.dev>` (see Resend below) |
| `CRON_SECRET` | server only | **yes** | At least 32 random characters. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `SUPABASE_TEST_PROJECT_REF` | RLS tests only | no | The `<ref>` part of your Supabase URL. The RLS tests refuse to run against any other project. |

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server on http://localhost:3000 |
| `npm run lint` | ESLint (must show 0 errors) |
| `npx tsc --noEmit` | Type-check |
| `npm test` | Unit tests (offline) |
| `npm run test:rls` | Row-level security tests against your Supabase project (temporary test users, deleted afterwards) |
| `npm run test:rls:cleanup` | Deletes leftover `rls-test-...@example.com` users if a test run was interrupted |
| `npm run build` | Production build |
| `npm run ext:build` / `ext:watch` | Builds the browser extension into `extension/dist` |
| `npm run ext:package` | Builds the extension for production and writes the download zip to `public/downloads/` (see Releasing the extension) |
| `npm run db:types` | Regenerates `lib/database.types.ts` from the linked database |
| `npm run check:supabase` | Checks that the URL and publishable key work and that open signup is off |
| `npm run reminders:run` | Runs the reminder job once against the local app |

---

## 2. Supabase setup

1. Create a project at [supabase.com](https://supabase.com) (the free plan is enough).
2. **Close signups**: Authentication → Sign In / Providers → turn off **Allow new users to sign up**. Link Vault is invite-only; the app creates invited accounts itself.
3. **Create your own account**: Authentication → Users → Add user → Create new user, with **Auto Confirm User** on.
4. Copy the project URL, publishable key and secret key into `.env.local`.
5. **Apply the database migrations** with the Supabase CLI (installed as a dev dependency):
   ```
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push --remote --dry-run   # shows what would be applied
   npx supabase db push --remote
   ```
   The migrations in `supabase/migrations/` create every table with row-level security, the profile trigger, the scheduled reminder job, and enable the `pg_cron` and `pg_net` extensions.
6. **Auth URLs**: Authentication → URL Configuration. Set **Site URL** to your app's address (`http://localhost:3000` while you only run it locally; the production address once deployed) and add both addresses under **Redirect URLs**.
7. Check: `npm run check:supabase` should report "Connected", "Email sign-in enabled: yes" and "Open signup disabled: yes".

Password-reset emails are sent by the app through Resend, not by Supabase's built-in mailer, so you do not need to edit Supabase's email templates.

---

## 3. Resend setup (email)

Emails: review reminders and password resets.

1. Create an account at [resend.com](https://resend.com) and an API key with sending access. Put it in `RESEND_API_KEY`.
2. **Testing**: set `EMAIL_FROM=Link Vault <onboarding@resend.dev>`. Resend's test sender only delivers to the email address of your Resend account.
3. **For friends**: add and verify your own domain in Resend (Domains → Add domain, then the DNS records it shows), then use an address on it, e.g. `EMAIL_FROM=Link Vault <vault@yourdomain.com>`.

---

## 4. Reminders

Reminders are stored in UTC and entered in each user's timezone (Settings → Preferences → Timezone). Every 5 minutes, Supabase Cron (`pg_cron`) calls the app's `POST /api/cron/reminders` with `CRON_SECRET`; the app claims due reminders and emails each one once.

- **Local test**: with `npm run dev` running, set a reminder a minute or two ahead on any link, wait until that time, then run `npm run reminders:run`. It prints how many reminders were sent. Running it again sends nothing for the same reminder.
- **Production**: Supabase cannot reach `localhost`, so the scheduled job only starts working once the app is deployed and the two Vault secrets below are set (deployment step 6).

To see whether the job ran (Supabase → SQL Editor):

```sql
select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
select status_code, content, created from net._http_response order by created desc limit 5;
```

---

## 5. Browser extension (Chrome and Edge)

**For friends (no web store):** after signing in they open **Settings → Browser extension → Get the extension** (`/extension`). New users land there right after signing up with an invite. The page has the Download button, install steps for Chrome and Edge, how to update, and troubleshooting. The download is only available to signed-in users.

**No install:** the same page offers a "Save to Link Vault" bookmarklet. Clicked on any page, it opens the app in a new tab with the Add link dialog filled in (`/?add=<url>&title=<title>`; only http(s) addresses are accepted, and if you are signed out you come back to it after signing in). A few sites with strict security settings block bookmarklets; the extension works there.

**For development:** see [`extension/README.md`](extension/README.md). In short: `npm run ext:build`, then in `chrome://extensions` or `edge://extensions` turn on Developer mode, click **Load unpacked** and choose `extension/dist`. `ext:build` uses the address in `NEXT_PUBLIC_SITE_URL`.

### Releasing the extension

1. Change the extension (source in `extension/`; test it with `npm run ext:build` or `ext:watch` and **Load unpacked** on `extension/dist`).
2. Bump `EXTENSION_VERSION` in `extension/vite.config.mts` (for example `1.0.0` to `1.0.1`). Chrome and Edge compare this number, and friends see it on the `/extension` page.
3. Run `npm run ext:package`. It builds for `https://link-vault-khaki.vercel.app` (your `.env.local` is not changed), checks that the manifest points there, and writes `public/downloads/link-vault-extension.zip` and `public/downloads/link-vault-extension.json`.
4. Commit both files together with the change (`npm run lint`, `npx tsc --noEmit` and `npm test` first, as always).
5. Push. Vercel deploys, and `/extension` offers the new version. The Download button adds `?v=<version>` to the address, so no cache serves the old zip.

---

## 6. Deploying to Vercel

1. **Push the repository to GitHub** (private is fine).
2. In [Vercel](https://vercel.com): **Add New → Project**, import the repository. Framework preset: Next.js. Build command and output stay at their defaults (`npm run build`).
3. **Environment variables** (Project → Settings → Environment Variables, for Production):

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | same as locally |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | same as locally |
   | `SUPABASE_SECRET_KEY` | same as locally (mark as Sensitive) |
   | `NEXT_PUBLIC_SITE_URL` | your production address, e.g. `https://link-vault.vercel.app` (no trailing slash) |
   | `RESEND_API_KEY` | your Resend key (Sensitive) |
   | `EMAIL_FROM` | your sender address |
   | `CRON_SECRET` | a new random value of 32+ characters (Sensitive) |

   `SUPABASE_TEST_PROJECT_REF` is not needed on Vercel. `NEXT_PUBLIC_` values are baked into the build, so redeploy after changing them.
4. **Deploy**, then open the production address and sign in with your account.
5. **Supabase auth URLs**: Authentication → URL Configuration. Set **Site URL** to the production address and keep both the production address and `http://localhost:3000` in **Redirect URLs**.
6. **Point the reminder job at the deployed app**: Supabase → SQL Editor, run (with your values):
   ```sql
   select vault.create_secret('https://link-vault.vercel.app/api/cron/reminders', 'linkvault_reminders_url');
   select vault.create_secret('<the same value as CRON_SECRET on Vercel>', 'linkvault_cron_secret');
   ```
   To change one later: `select vault.update_secret((select id from vault.secrets where name = 'linkvault_cron_secret'), '<new value>');`
   Within 5 minutes, `net._http_response` (see Reminders) should show a `200` from the app.
7. **The extension download** is already in the repository (`public/downloads/`, built by `npm run ext:package` for `https://link-vault-khaki.vercel.app`). If your production address is different, change `PRODUCTION_SITE_URL` in `scripts/package-extension.mjs` and run it again. Install it from `/extension` like your friends do.
8. Optional: `@vercel/analytics` is included from the original template and only reports page views if you enable Web Analytics for the project in Vercel. Leave it off for no tracking.

---

## Security in short

- Every table has row-level security; users only ever see their own rows, plus shares addressed to them. `npm run test:rls` proves this against the real database.
- The secret key is used only in server code (`lib/supabase/admin.ts`, which fails the build if imported in the browser).
- All input is validated on the server with zod; the extension saves through the same validation.
- The link-preview fetcher refuses internal addresses, re-checks every redirect, pins DNS answers, and limits time, size and content type (`lib/metadata/`).
- Invites are single-use, expire after 7 days and are stored hashed; share acceptance and reminder sending are idempotent; the CSV export neutralizes spreadsheet formulas.

## Project structure

```
app/                  pages, server actions and API routes
components/           UI (v0 design) and feature components
lib/                  validation, database access, metadata fetcher, citations, time zones, email
extension/            Chrome/Edge extension source (built into extension/dist)
supabase/migrations/  database migrations (tables, RLS policies, functions, cron job)
supabase/tests/       RLS and database tests (npm run test:rls)
docs/                 product, architecture, decisions, roadmap
```
