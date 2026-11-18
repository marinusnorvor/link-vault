# Link Vault browser extension (Chrome and Edge)

A small popup that saves the page you are on to your Link Vault and lets you search your saved links. It uses the same account as the web app.

## What it can access

- **activeTab** and **scripting**: when you click the toolbar button, the popup reads the current tab's address and its meta tags (title, description, preview image, citation tags). Nothing is read until you open the popup, and only on that tab.
- **storage**: keeps your sign-in session, so you stay signed in.
- **Host access**: only your Link Vault app (the `NEXT_PUBLIC_SITE_URL` it was built with). Saving and listing go through the app's `/api/extension/*` routes, which check every save the same way the web app does.

The bundle contains only the Supabase project URL and the publishable key. Both are public by design, and row-level security protects the data. The secret key is never included: the build only reads variables that start with `NEXT_PUBLIC_`.

## Build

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
