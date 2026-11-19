# Link Vault browser extension (Chrome and Edge)

A small popup that saves the page you are on to your Link Vault and lets you search your saved links. It uses the same account as the web app.

## What it can access

- **activeTab** and **scripting**: when you click the toolbar button, the popup reads the current tab's address and its meta tags (title, description, preview image, citation tags). Nothing is read until you open the popup, and only on that tab.
- **storage**: keeps your sign-in session, so you stay signed in.
- **Host access**: only your Link Vault app (the `NEXT_PUBLIC_SITE_URL` it was built with). Saving and listing go through the app's `/api/extension/*` routes, which check every save the same way the web app does.

The bundle contains only the Supabase project URL and the publishable key. Both are public by design, and row-level security protects the data. The secret key is never included: the build only reads variables that start with `NEXT_PUBLIC_`.

## Build (for development)

The extension uses the web app's packages, so run `npm install` in the repository root first.

```
npm run ext:build        # builds into extension/dist
npm run ext:watch        # rebuilds on every change while you work on it
```

The build reads `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SITE_URL` from the repository's `.env.local`. For local testing, `NEXT_PUBLIC_SITE_URL` is `http://localhost:3000`, and `npm run dev` must be running while you use the extension.

For the deployed app, build with the production address instead:

```
# PowerShell
$env:NEXT_PUBLIC_SITE_URL = "https://your-app.vercel.app"; npm run ext:build
# macOS / Linux / Git Bash
NEXT_PUBLIC_SITE_URL=https://your-app.vercel.app npm run ext:build
```

A variable set in the shell wins over the value in `.env.local`.

## Load it in Chrome

1. Go to `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `extension/dist` folder.
4. Pin Link Vault from the puzzle-piece menu so the button is always visible.

## Load it in Edge

1. Go to `edge://extensions`.
2. Turn on **Developer mode** (left side or bottom left).
3. Click **Load unpacked** and choose the `extension/dist` folder.
4. Show the button in the toolbar from the extensions menu.

## After rebuilding

After `npm run ext:build`, open the extensions page and click the reload icon on the Link Vault card (or use `ext:watch` and reload the card). Close and reopen the popup to see the change.

## Use it

1. Click the Link Vault button and sign in with your Link Vault email and password.
2. **Save tab**: shows the page's title, description and preview. Pick a type, add tags and a note, then **Save to Link Vault**. If the page is already in your library you see **Already saved** and **Open in app**.
3. **Library tab**: your most recent 200 links, with search and type filters. Click one to open it.
4. The sign-out button is in the popup's header.

Pages that are not web pages (for example `chrome://` pages or the extension stores) cannot be saved.

## Icons and version

- Icons: `extension/icons/icon-16.png`, `icon-32.png`, `icon-48.png` and `icon-128.png`, copied into the build and listed in the manifest (extension icons and the toolbar button). The popup header shows `public/icon.svg`.
- Version: `EXTENSION_VERSION` in `extension/vite.config.mts`.

## Distribution and releases

Friends do not build anything. They download a zip from the app's signed-in `/extension` page and load it with **Load unpacked**; that page has the install, update and troubleshooting steps. The zip and a small `link-vault-extension.json` (version, size, SHA-256) live in `public/downloads/` and are committed.

To release a new version:

1. Change the extension (source in `extension/`; test it with `npm run ext:build` or `ext:watch` and **Load unpacked** on `extension/dist`).
2. Bump `EXTENSION_VERSION` in `extension/vite.config.mts` (for example `1.0.0` to `1.0.1`). Chrome and Edge compare this number, and friends see it on the `/extension` page.
3. Run `npm run ext:package`. It builds for `https://link-vault-khaki.vercel.app` (your `.env.local` is not changed), checks that the manifest points there, and writes `public/downloads/link-vault-extension.zip` and `public/downloads/link-vault-extension.json`.
4. Commit both files together with the change (`npm run lint`, `npx tsc --noEmit` and `npm test` first, as always).
5. Push. Vercel deploys, and `/extension` offers the new version. The Download button adds `?v=<version>` to the address, so no cache serves the old zip.

The zip is built from `extension/dist` with `manifest.json` at its root, by a small zip writer in `scripts/zip.mjs` (no extra dependency). Every file gets the same fixed date, so packaging unchanged code gives a byte-identical zip.
