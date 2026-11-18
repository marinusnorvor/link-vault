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
