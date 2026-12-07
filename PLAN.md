# Sidequest: tech stack and build plan

Draft, 6 Dec 2026. Based on the app brief (`docs/BRIEF.md`). Nothing is built yet.

## Tech stack

| Part | Choice | Why |
| --- | --- | --- |
| App | Next.js (App Router) + TypeScript | One build for phone and computer, every screen has its own URL, deploys well to Vercel. |
| Styling | Tailwind CSS with CSS variables for themes | Light and dark mode from the device setting, client colours as variables, dense layout. |
| Fonts | Familjen Grotesk (headings), Inter (text, tabular numbers) via next/font | Matches the brief. Loaded from the app itself, so no Google Fonts call from users' browsers. |
| Database, sign-in, live updates | Supabase: Postgres, Auth (email link and Google), Realtime | Row Level Security makes each row readable and writable only by its owner. Realtime pushes changes to other open devices. |
| Offline | IndexedDB on the device (Dexie) + a queue of unsent changes | Every change saves on the device first, then syncs. Built into the data layer from step 2, switched on fully in step 7. |
| Home screen app | Web app manifest + service worker (Serwist) | "Add to home screen", works with bad signal. No app store. |
| Dates | date-fns + date-fns-tz | Every calculation uses the user's own time zone and local "today". |
| Tests | Vitest for the rules (overdue, next item, sort order, repeats, late payment); Playwright for the "done means" path | The rules section of the brief becomes a test file. |
| Usage stats (step 8) | Vercel Web Analytics or Plausible | No cookies, no personal data. |
| Payments (step 11) | Stripe Checkout + customer portal | Later, after testing. |

## Design choices that affect everything later

These are cheap to get right now and expensive to change later.

- IDs are made on the device (UUIDs), so things created offline already have their final ID.
- Every row has user_id, created_at, updated_at and deleted_at. Deletes are soft at first, so an offline device can learn about them. A nightly job removes them for good after 30 days.
- Last write wins per row, using updated_at. That is enough for one person using two devices.
- Repeating items are stored once, with a repeat rule. Occurrences are worked out on the device. Ticking off or changing one occurrence stores an exception row for that date, so the rest stay open. "Change all future ones" splits the series at that date.
- Money is stored as an amount in minor units plus a currency code (for example 150000 + "SGD"). Totals are added up per currency and never mixed.
- Each user's time zone is stored (taken from the browser at sign-up). Not used yet; kept for reminders later.

## Database tables (step 1)

- **profiles**: user id, display name, currency, time zone, field, morning email on or off and time, finished setup or not.
- **clients**: name, colour (0 to 7 from the palette), contact name, email, phone, notes.
- **projects**: title, client, role, stages (text list), current stage, status (active or done), summary, manual next step, fee amount, fee currency, fee type (fixed, hourly, day rate), payment status, invoice date, payment terms in days (default 30), notes, links (label and URL list), sort order, finished at.
- **items**: title, kind (11 types), project, date, end date, time (free text), note, status (todo or done), gear list, asked on (for questions), repeat rule (none, weekly, every 2 weeks, monthly) and repeat end date.
- **item_exceptions**: item, occurrence date, done or skipped, optional changed fields.
- **stage_templates**: name, field, stages. The built-in templates live in the code; this table holds only the user's own.

Every table has Row Level Security on, with one rule: user_id = auth.uid() for reading, adding, changing and deleting. A test checks that user B cannot read or change user A's rows.

## Build order

The brief's 11 steps, each finished and checked before the next.

1. Setup, sign-in, database. Next.js app, Supabase project, email link and Google sign-in, signed-out and signed-in pages, the tables above with per-user rules, a privacy test, PWA manifest, fonts, colours, light and dark mode.
2. Projects and clients: forms, Board with project cards, stage meter, client chips.
3. Dates: add, edit, tick off, repeats. Project detail with the stage stepper.
4. Today and Next 7 days panels, summary figures.
5. Clients screen, Timeline, search.
6. First-run setup, Settings, stage templates. (Morning email dropped: see decisions below.)
7. Offline sync switched on, Money section, empty states, errors, celebration, phone polish.
8. Privacy page, privacy-friendly usage stats.
9. Deploy to Vercel, test on a real phone.
10. Invite testers, "Send feedback" button.
11. Stripe and the free-tier limit.

## Decisions made since this plan

- **6 Dec 2026 – Audience narrowed.** For now Sidequest is for people working in live performance and music studios (stage crew, sound and lighting engineers, performing and session musicians, musical directors, producers, mix and mastering engineers, composers). The brief's other fields (design, photo, video, writing) are set aside.
- **Stage templates moved forward from step 6.** The project form picks stages from a built-in template (General; Live: performing musician, musical director, live sound engineer, lighting designer/operator, stage crew & production, stage manager; Studio: producer, session musician, recording engineer, mix engineer, mastering engineer, composer/arranger), remembers the last one used on the device, has an optional editor to rename, reorder, add and remove stages, and a "Custom" choice that starts from empty stages. Saving your own templates stays in step 6. The templates are in `src/lib/rules/stage-templates.ts`.
- **6 Dec 2026 – No morning email.** Reminders will come later as notifications from an installed app instead, so step 6 doesn't send email and Settings has no email or time-zone options. The profile's email and time-zone columns stay in the database, unused.
- **6 Dec 2026 – A note for each stage.** On a project page you can tap any stage to read or write its note (the current stage's note shows by default), and the project's general notes can be written in place too. Stage notes move with their stage when stages are renamed or reordered in Edit project; removing a stage with a note, or switching to a template without that stage, asks first. Stored as `projects.stage_notes` (one entry per stage). Search and the projects spreadsheet include them.
- **6 Dec 2026 – Settings and first run (step 6).** New accounts get a three-step setup (your work → the stages new projects start with, plus currency; first client; first project), every step skippable. Settings has: stages for new projects, currency, your own stage templates (new, copy a built-in one, edit, delete), export (everything as JSON, or projects/dates/clients as spreadsheets), sign out, and delete account (type DELETE). "Sign out" moved from the top bar into Settings; the top bar has a Settings button instead.
- **6 Dec 2026 – Offline, money list and polish (step 7).** Sidequest now opens and works with no signal once it has been opened online on that device: a service worker (`public/sw.js`) keeps the pages and app files, data was already on the device. A note at the top says when you're offline and how many changes will sync. Pages for one project, date or client live in `src/app/(app)/view/*` (the addresses are unchanged, via rewrites in `next.config.ts`) so one saved copy serves every id, including projects made offline. The Clients screen has a "Who owes you" list (unpaid invoices, late ones first, with Mark as paid and Undo; finished jobs still to invoice). Loading messages say what's loading and add a calm note after 10 seconds; a change that can't be saved shows a short message at the bottom. Finishing a project shows "Quest complete!" with a little confetti (message only with reduced motion). Everything checked at 360px wide in light and dark: no sideways scrolling, tap targets at least 44px, form text 16px.
- **7 Dec 2026 – Privacy page and usage stats (step 8).** `/privacy` explains in plain language what's stored, where (Supabase, Vercel, plus a copy on each device), who can see it, usage stats, cookies, never sold, and how to export or delete; it's open signed in or out and linked from sign-in and Settings. Usage stats use Vercel Web Analytics (chosen over Plausible: no extra account, no cookies). Before each page view is sent, the address is cleaned: anything after `?` or `#` (search words, sign-in codes) is dropped and project/client/date ids become `:id`. Browsers sending Do Not Track or Global Privacy Control aren't counted. Page views only: no custom events. Questions about data go to "the person who invited you" until there's a contact address.
- **7 Dec 2026 – Sign in with a code (step 9).** On an iPhone, an app added to the home screen keeps its own sign-in, and email links open in Safari instead, so a link alone can't sign in the home-screen app. The sign-in email now also carries a code (Supabase's `{{ .Token }}`), and after sending the email the sign-in page has "Or type the code from the email". The link still works as before. The real-phone checklist is `docs/PHONE-TEST.md`.

## What I need from you

- Node.js on this Mac. It isn't installed, so nothing can be built or run yet. See the options in chat.
- A Supabase project (free tier is fine). Create it at supabase.com, then put its project URL and anon key in .env.local (I'll make a template). For Google sign-in, a Google Cloud OAuth client; I'll give step-by-step instructions when we get there. Email-link sign-in works without it.
- Price (blank in the brief). Suggestion: US$5 a month or US$48 a year, shown in the user's currency, with the free tier at 3 active projects. Not needed until step 11.
- Week start. The Timeline groups by week. Suggestion: Monday, with a setting later.
- **6 Dec 2026 – Invoicing happens at the end of a job.** The project form only asks for the fee (amount, currency, fee type). Marking a project with a fee finished shows a "Time to invoice" box on its page (amount, invoice date, payment terms, "Mark as invoiced"), then "Mark as paid". Running projects show their fee quietly on the card; finished-but-not-invoiced ones say "To invoice"; invoiced ones say "Unpaid". An invoice can still be recorded early ("Record an invoice now"). Projects with no fee are never asked for an invoice.
