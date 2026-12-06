# Sidequest: app brief for Claude Code

Dec 6, 2026 · @Weiwen Seah

## How to use this brief

Fill in the blanks under Your decisions, then paste the whole brief into Claude Code in a new, empty folder and ask it to plan the build before writing code. Every new user starts with an empty board: there is no sample data in this brief, and none should be built in.

A good first message to Claude Code: "Read this brief. Propose a tech stack and a plan for the first working version, ask me anything that's unclear, then build step 1."

## Your decisions

These are yours to fill in before you start. Leave a line blank and Claude Code will suggest an answer and ask you to confirm it.

| Decision | Your answer |
| --- | --- |
| Where people use it (web, phone, both) | A web app that works well on phones and can be added to the home screen. One build for phone and computer, no app store. |
| Who it is for first (just you, a few friends, the public) | You plus 5 to 10 freelancer friends from different fields, testing for about a month. Then the public. |
| Free, paid, or free with a paid tier | Free during testing. Then a free tier with a limit (for example 3 active projects) and a paid plan with no limit. |
| Price, if paid | |
| Sign-in method (email link, Google, Apple) | Email link (no password) and Sign in with Google. |
| Hosting (for example Vercel) | Vercel for the app, Supabase for the database and sign-in. |
| Domain name | Decide just before the public launch. Ideas to check: sidequest.app, getsidequest.com, sidequest.studio. |
| Brand colours and fonts | Calm base, one colour per client, red only for overdue, plus one bright accent (warm yellow or coral) for buttons and the logo. Familjen Grotesk headings, Inter text. |
| Reminder channels (email, push, none in v1) | A daily morning email in v1: today, overdue, next 7 days. Push notifications later. |
| Default currency for fees | Each user picks their currency at sign-up, defaulting to their country's. Fees are saved as amount plus currency. |
| Default stages for a new project | Brief, In progress, Client review, Revisions, Delivered. Plus stage templates by field (music, design, photo, video, writing) and user-saved templates. |
| Anything else it must do | Client contact details. A "waiting X days" counter on questions to clients. Later: a calendar feed for Google or Apple Calendar. |

## What Sidequest is

Sidequest is a deadline and project tracker for freelance creatives: musicians, designers, photographers, video editors, writers, illustrators, animators, sound engineers, content creators, makeup artists and stylists. Many also mix in a salaried job, teaching and personal life, so Sidequest handles work that isn't for a client too. They juggle many projects from many clients at once, and their dates live in emails, chats and calendars. Sidequest puts every client, project, deadline, session and unanswered question in one place, and answers four questions at a glance:

1. What do I have to do today?
2. What's coming up in the next 7 days?
3. For each project, what stage is it at, what's next, and what am I waiting on from the client?
4. Who owes me money?

It should feel calm and quick, like checking a call sheet. The main use is a 2-minute check-in each morning and quick updates during the day, mostly on a phone.

## Screens and features

The app has five screens plus two forms. A top bar holds the app name, tabs for Board, Clients and Timeline, and two always-visible buttons: "+ Add date" and "New project". A search box finds projects, clients and dates. Each screen has its own URL so it can be bookmarked.

### 1. Board (home screen)

- Today panel: everything due or happening today, plus every overdue task, oldest first. Each row shows the time, the title, the client and project, and a badge ("3d overdue", "due today", or the type, such as "session"). Clicking a row opens its project.
- Next 7 days panel: every open dated item from tomorrow to 7 days out, by date. Badge shows "tomorrow" or "in 4d", in red for tasks and deadlines within 3 days.
- Summary figures: active projects, clients with open work, tasks overdue (red when above 0), due in the next 7 days, waiting on an answer, invoices awaiting payment.
- Client filter: "All clients" plus one button per client. The choice is remembered on that device.
- Project cards in a grid, sorted with overdue projects first, then by next date. Each card shows: client chip (in that client's colour), role chip, overdue count, project title, a segmented stage meter with the current stage name and "Stage 2 of 4", the next step, and a footer with the key deadline or show date, open questions and an "Unpaid" badge with the fee.
- Finished projects in a collapsed section underneath.

### 2. Project detail

- Back link to the Board, and Previous / Next buttons to step through active projects.
- Header: client chip, role, title, one-line summary.
- Buttons: Add date to this project, Add something I'm waiting on, Edit project, Mark finished (or Reopen).
- Stage stepper: every stage in a row, done stages filled, the current one marked "Now". Buttons: "Back a stage" and "Move to (next stage)".
- Next step: the manual next step if set, otherwise the next dated item, with its date and countdown.
- Overdue list (red), Still to do list, and a collapsed Done list. Each item has a checkbox to mark it done; clicking its title opens the edit form.
- Side column: Waiting on (questions for the client, each with a "waiting X days" counter that turns red after 7 days, and an "Answered" button), Money (fee and a payment status picker: not invoiced, invoiced, paid), Links (one tap to the brief, the file folder and drafts), and Notes.

### 3. Clients

The total of everything unpaid, across all clients, sits at the top. Below it, one card per client, in that client's colour, showing: active and finished project counts, overdue count, unpaid total, each active project with its next date, and a "Show on board" button that filters the Board to that client.

### 4. Timeline

A week-by-week list ("This week", "Next week", "Week of 21 Dec"), grouped by day with a large date. Overdue items appear on today. Toggles: "Show all dates" (default is the next 7 days) and "Show finished". Items not linked to a project, such as a holiday or a lesson, show here too.

### 5. Add or edit a date (form)

Fields: what is it (required), type, project (or none), date, end date (for multi-day things like a run of shows), time (free text such as "7pm-10pm"), repeat (none, weekly, every 2 weeks, monthly, with an end date), notes. Editing adds a Delete button that needs a second tap to confirm.

### 6. New or edit project (form)

Fields: project name (required), client (type a new one or pick an existing one), your role, stages (one per line, prefilled with the default stages), one-line summary, next step (optional; overrides the next date), fee and fee type (fixed, hourly, day rate), payment status, invoice date and payment terms, links (label and URL, as many as needed), notes. Deleting a project also deletes its dates, after a second-tap confirm.

### 7. Settings

Currency, the morning email (on or off, and what time it arrives), stage templates (the built-in ones by field, plus the user's own, which they can add, edit and delete), export all data, and delete account.

## Data model

Each user owns their own clients, projects and items. No user can ever see another user's data.

**Client:** id, user id, name, colour (assigned automatically from a palette of 8, editable), contact name, email, phone, notes. In v1 a client can be stored as a name on the project, but a separate table makes renaming and the Clients screen easier.

**Project:**

| Field | Type | Notes |
| --- | --- | --- |
| title | text | required |
| client | client id | optional |
| role | text | e.g. Producer, Musical director |
| stages | list of text | e.g. Brief, First draft, Revisions, Delivery |
| stage | number | index of the current stage, starting at 0 |
| status | active or done | |
| summary | text | one line |
| next | text | optional manual next step |
| fee | text or number + currency | |
| pay | not invoiced, invoiced, paid | |
| notes | long text | |
| order | number | tie-breaker for sorting |

**Item** (anything with a date, or a question):

| Field | Type | Notes |
| --- | --- | --- |
| title | text | required |
| kind | one of the types below | |
| project | project id | optional |
| date | date | optional for questions |
| endDate | date | for multi-day items |
| time | free text | e.g. "7pm-10pm", "call time TBC" |
| note | long text | |
| status | todo or done | for a question, done means answered |
| gear | list of text | optional "bring" list for shows and sessions |

Item types: task, deadline, target date, session or shoot, show or gig, rehearsal, meeting, lesson, event, travel, waiting on an answer. Task, deadline and target date are "tasky": they can be overdue. The others are bookings: they just happen on their date.

Also stored: each project has a links list (label and URL). Each question stores the date it was asked, for the "waiting X days" counter. Each user has settings: currency, morning email on or off and its time, and their saved stage templates (name plus list of stages).

Repeats, payments and fee types: an item can repeat (weekly, every 2 weeks or monthly, until an end date), and ticking off one occurrence leaves the rest open. A project also stores the date its invoice was sent, payment terms in days (default 30), and a fee type (fixed, hourly or day rate).

## Rules and calculations

All dates use the user's own time zone, and "today" is their local date.

- Overdue: a tasky item that isn't done and whose date is before today. Bookings are never overdue.
- Today: open items whose date is today, or whose date range covers today, plus all overdue items.
- Next 7 days: open dated items from tomorrow to 7 days from today. Lessons may be hidden here if there are many.
- A project's next item: the oldest overdue item if there is one. Otherwise the first tasky item due within 14 days. Otherwise the next upcoming item.
- A project's key date: the next deadline or show, shown on its card as "Due 23 Dec · in 17d". Red within 3 days, grey within 7, blue after that.
- Project sort order: projects with overdue items first, then by next item date, then by order. Projects with nothing scheduled go last.
- Manual next step: if a project has one, the card shows it instead of the next item, unless something is overdue.
- Stage: never goes below 0 or past the last stage. If stages are edited, the current stage is clamped to fit.
- Countdown wording: "today", "tomorrow", "in 4d", "3d overdue".
- Repeating items: each occurrence shows on its own date in Today, Next 7 days and the Timeline. Editing asks whether to change this one or all future ones.
- Late payment: a project marked invoiced whose invoice date plus payment terms is before today shows "Payment 5d late" in red on its card, its Money section and the Clients screen.
- Totals: unpaid totals add fixed fees and any amount typed for hourly or day-rate work. Hourly and day-rate fees with no amount are listed but not counted.

## Accounts, privacy and first run

Every user signs in and gets their own private, empty board. Data is stored on a server so it syncs between phone and computer, and changes show up on other open devices without a refresh.

- Database rules must make every row readable and writable only by its owner.
- A new user goes through a 3-step setup: their field (which picks a stage template), their first client, and their first project. Anyone who skips it lands on the Board with a friendly empty state: "No projects yet. Start with the job you're most worried about," and a New project button.
- Every empty panel has its own message, such as "Nothing due or booked today."
- Loading states say what's loading. If data hasn't arrived after 10 seconds, show a calm notice instead of a spinner forever.
- If a save fails, show a short message and keep what the user typed.
- Users can export all their data as a CSV or JSON file and delete their account.
- Works with bad signal: changes save on the device first and sync when the connection returns, with nothing lost. Show a small "Offline, will sync" note while offline.
- Privacy page in plain language before the public launch: what is stored, that it is never sold, and how to export or delete it.

## Look and feel

Calm, dense and easy to scan, like a production call sheet. Colour is used for meaning, not decoration.

- Each client gets its own colour, used on its chips, card stage meter and stage stepper.
- Red is only for overdue things. Use one accent colour for buttons and links.
- Light and dark mode, following the device setting.
- Mobile first: works on a 360px-wide phone, with tap targets of at least 44px and form inputs at 16px so phones don't zoom in.
- A friendly display font for headings and a clear sans-serif for text, with tabular numbers for dates.
- Keyboard-accessible, with visible focus outlines and labelled controls.
- A bit of fun that fits the name: everyday screens stay calm, but marking a project finished gets a small celebration, and the Board shows "Quests completed this year". Respect reduced-motion settings.

## Build order and scope

Build in this order, and get each step working before starting the next:

1. Project setup, sign-in, and the database with per-user privacy rules.
2. Create and edit projects and clients. Board with project cards.
3. Add, edit and tick off dates, including repeating dates. Project detail screen with the stage stepper.
4. Today and Next 7 days panels, and the summary figures.
5. Clients screen (with unpaid totals and late payments), Timeline and search.
6. Guided first run, Settings, stage templates and the daily morning email.
7. Offline sync, Money section, empty states, error handling, dark mode, the finished-project celebration and phone polish.
8. Privacy page and basic, privacy-friendly usage stats (no personal data).
9. Deploy to Vercel and test on a real phone.
10. Invite the 5 to 10 testers. Add a "Send feedback" button in the app.
11. After testing: connect payments (for example Stripe) and the free-tier limit.

Out of scope for v1 (good ideas for later): push notifications, a calendar feed for Google or Apple Calendar, invoicing and payments, sharing a project with a client or collaborator, file attachments, and teams.

**Done means:** a brand-new user can sign up, add a client and a project with stages, add dates, see them on Today, Next 7 days, the Board and the Timeline, tick things off, move stages, and see the same data on their phone and computer.
