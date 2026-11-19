# Product: Link Vault

## Purpose

A place to keep links found while browsing so they are not lost in WhatsApp chats or browser tabs. Each link shows what it is about (title, description, image, citation details). Links can have an optional review reminder. Opportunities (jobs, scholarships, fellowships and so on) can be moved into an applications tracker. Links can be shared with friends who have their own accounts.

## Components

1. **Web app** is the product. It works fully on its own: everything can be added and edited manually. It must also work well in a phone browser (responsive). There is no native mobile app.
2. **Chrome/Edge extension** is only a connector to the same account:
   - **Quick save**: save the current page to the vault in one click, with optional type, tags, note and reminder.
   - **Quick view**: browse and search saved links with previews, and click one to open it.
   - It shows an "Already saved" state when the current page is already in the vault.
   - It is installed from a signed-in page in the app (`/extension`: download, install, update and troubleshooting steps), not from a web store. A "Save to Link Vault" bookmarklet on the same page is the no-install fallback.

Anything saved from the extension appears in the web app, and the reverse.

## Users and access

- **Invite-only.** Open signup is disabled. Existing users generate invite links. Each link is single-use and expires. A friend opens the link and creates their own account.
- Every user has a private library. Users only ever see their own data plus items explicitly shared with them.
- The first account (the owner) is created by hand in the Supabase dashboard.

## Core concept: two kinds of saved link

1. **A link to review later**: article, book, research paper, tool, other. Lives in the Library, with an optional reminder.
2. **An opportunity that needs an application**: scholarship, job, fellowship and so on. It is a saved item of type Opportunity. When the user decides to apply, they click **Start application**, which creates an Application tracked in My applications.

## Sidebar structure

- **LIBRARY**: All links, Review later (items with a reminder), Favorites
- **APPLICATIONS**: Opportunities (type Opportunity, not yet applying and not dismissed), My applications (the tracker)
- **Shared with me** (unread badge)
- **YOUR SPACE**: Profile & answers, Settings

## Features (v1)

### Saving links
- Add manually in the web app, or save through the extension.
- Fields: URL, title, description, preview image, site name, type, organization (optional), private note, tags, favorite.
- Types: Opportunity, Article, Book, Paper, Tool, Other.
- Title, description, image and site name are fetched automatically when a link is added. Every field stays editable. If a page has no image, show a placeholder (colored tile with favicon or first letter).
- For Article, Book and Paper: citation fields (authors, publication date, publisher or journal, DOI), a formatted APA citation, and a copy button. Citation data is not always available, so it is always editable.

### Browsing
- Grid and list view, search, filters (type, tag, has reminder, favorites), sorting (newest, oldest, title, reminder date).
- Item detail page: preview, description, note, citation, tags, reminder, "Open original", "Mark as favorite", "Share", "Delete".

### Review reminders
- Optional, per item: pick a date and time. Interpreted in the user's timezone (stored on their profile).
- Delivered by email. One reminder per item.

### Opportunities and applications
- **Opportunities** page: saved items of type Opportunity with no application yet. Actions: **Start application**, **Not applying** (hides it from this list; the link stays in the Library).
- **My applications**: table view, with an optional board view grouped by status. Columns: title, organization, status, deadline (red when overdue, amber within 7 days), checklist progress, last updated.
- Statuses: Preparing, Applied, Interview, Offer, Rejected.
- **Application detail**: status, deadline, applied date, notes, requirements checklist (add, tick, remove, progress bar), link back to the saved item.

### Profile & answers
- Reusable text entries (label, text, category) such as bio or essay answers, each with a Copy button. Not autofill: the user copies from here when applying.

### Sharing
- Send an item to another user by email or username, with an optional message.
- It arrives in the recipient's **Shared with me** inbox. They accept (which creates their own separate copy in their library) or decline.
- The sender's private note is only included if the sender chooses to include it.
- A person without an account can be invited via an invite link.

### Export
- CSV export of the user's whole library.

## Out of scope for v1

Autofill on external application sites. Native mobile app. Shared folders or collections. Public share links. AI features (summaries, drafting). Firefox and Safari extensions. Team or organization accounts. Offline mode.

## Success criteria

- A link can be saved from any page in under 3 seconds with the extension.
- No data is ever visible to a user who should not see it.
- The owner uses it daily instead of WhatsApp-to-self.
