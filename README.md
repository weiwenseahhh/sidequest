# Sidequest

A deadline and project tracker for freelance creatives. See [docs/BRIEF.md](docs/BRIEF.md) for what it does and [PLAN.md](PLAN.md) for how it's being built.

**Status: build step 8 of 11** – sign-in, the private database, projects and clients, dates (including repeating ones), project pages with stages, the Board with Today, Next 7 days and summary figures, invoicing at the end of a job, the Clients screen with what you're owed, the Timeline, search, a short first-run setup, Settings (your work, currency, your own stage templates, export, delete account), working offline, a "Who owes you" list, phone polish, a privacy page (`/privacy`) and privacy-friendly usage stats.

**Step 8 needs no database changes.** It needs one switch in Vercel to start counting visits: see [step 8 below](#8-turn-on-usage-stats). Offline use starts working after the app has been opened once with a connection on that device.

---

## What's in here (plain language)

| Folder / file | What it is |
| --- | --- |
| `src/app/sign-in` | The sign-in page (email link or Google). |
| `src/app/auth/callback` | Where sign-in links and Google send people back to. |
| `src/app/(app)/board`, `projects`, `clients`, `timeline`, `search`, `dates` | The signed-in screens: the Board, projects, clients, dates, the Timeline and search. |
| `src/app/(app)/welcome`, `settings` | The three-step setup for new accounts, and Settings. |
| `src/lib/data` | Saves every change on the device first (IndexedDB), then syncs it with Supabase. |
| `src/app/privacy` | The privacy page, open to everyone (linked from sign-in and Settings). |
| `src/components/usage-stats.tsx`, `src/lib/rules/usage-stats.ts` | Usage stats: Vercel Web Analytics, with page addresses cleaned before they're sent. |
| `public/sw.js` | The service worker: keeps the app's pages and files on the device so Sidequest opens with no signal. Your data isn't in it (that's in IndexedDB). |
| `src/app/(app)/view` | The pages for one project, date or client. Addresses stay `/projects/<id>` and so on; `next.config.ts` points them here so one saved copy works for every id, even offline. |
| `src/lib/rules` | The app's rules (stages, Board order, money, client colours), each with tests. |
| `src/proxy.ts` | Runs before every page. Sends signed-out visitors to sign-in and signed-in visitors to the Board. (Next.js 16 renamed "middleware" to "proxy" – same thing.) |
| `src/app/globals.css` | Colours (light and dark), the warm-yellow accent, red for overdue, the 8 client colours. |
| `src/app/manifest.ts`, `public/icons` | Lets people "Add to Home Screen". |
| `supabase/migrations` | The database: tables, privacy rules, automatic profile creation. |
| `tests/privacy` | The test proving one user can't read or change another user's data. |
| `.env.local.example` | A template for the two Supabase settings. |

---

## Setting it up

You'll do this once. Allow about 30–45 minutes. You need accounts at [supabase.com](https://supabase.com), [vercel.com](https://vercel.com) and (for Google sign-in) [console.cloud.google.com](https://console.cloud.google.com). The free plans are enough.

Throughout, **YOUR-APP** means your Vercel address (for example `sidequest-abc.vercel.app`) and **YOUR-REF** means your Supabase project's ID (the random letters in its address, `https://YOUR-REF.supabase.co`).

### 1. Create the Supabase project

1. Sign in at supabase.com and click **New project**.
2. Name it `sidequest`, choose a strong database password (save it in your password manager), and pick the region closest to you and your testers.
3. Wait a minute or two for it to finish setting up.

### 2. Create the database tables (run the migrations)

1. In your Supabase project, open **SQL Editor** (left sidebar) and click **New query**.
2. Open the file `supabase/migrations/20261206000000_initial_schema.sql` from this repository on GitHub, click the **Copy** button, and paste the whole thing into the editor.
3. Click **Run**. You should see "Success. No rows returned".
4. Check: open **Table Editor**. You should see six tables: `profiles`, `clients`, `projects`, `items`, `item_exceptions`, `stage_templates`. Each should show as protected by RLS (no "RLS disabled" warning).

Run each migration file only once, in name order. Future build steps will add new files here; you'll run only the new ones.

**Step 6 added two files.** If you already ran the first one, run just these, one at a time, the same way (copy, paste into a new query, **Run**, "Success. No rows returned"):

- `supabase/migrations/20261213000000_delete_account.sql` – lets people delete their own account from Settings. Until it's run, "Delete my account" says it isn't set up yet and deletes nothing.
- `supabase/migrations/20261214000000_stage_notes.sql` – adds a note for each stage of a project. **Run this one before the new version goes live**: until it's run, the new version can't save changes to projects (they wait on the device and go through once it's run).

### 3. Get your two Supabase keys

1. In Supabase, click **Connect** at the top (or go to **Project Settings → API Keys**).
2. Copy the **Project URL** (`https://YOUR-REF.supabase.co`).
3. Copy the **anon public** key (it may be under a "Legacy API keys" tab). A newer **publishable** key (`sb_publishable_…`) also works.

These two values are designed to be public. **Never** copy the `service_role` or **secret** key anywhere in this project.

### 4. Put the app on Vercel with the keys

1. At vercel.com, click **Add New → Project** and import the `sidequest` GitHub repository.
2. Before clicking Deploy, open **Environment Variables** and add:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your anon (or publishable) key
3. Click **Deploy**. When it's done, note your address (YOUR-APP).

If you change these values later, redeploy (Deployments → ⋯ → Redeploy), because they're baked in when the app is built.

### 5. Tell Supabase where sign-in links may go

In Supabase: **Authentication → URL Configuration**.

1. **Site URL**: `https://YOUR-APP`
2. **Redirect URLs** – click **Add URL** for each:
   - `https://YOUR-APP/**`
   - `http://localhost:3000/**` (only needed if you run the app on your own computer)
   - Optional, for Vercel preview builds: `https://*-YOUR-VERCEL-TEAM.vercel.app/**`

### 6. Make email links work on any device

By default, an email link only works in the same browser that asked for it. People often ask on their laptop and open the email on their phone (or in their mail app's built-in browser), so change the email templates:

1. In Supabase: **Authentication → Emails → Templates**.
2. Open **Magic Link**. In the message body, replace `{{ .ConfirmationURL }}` with:
   ```
   {{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email
   ```
   For example: `<a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Sign in to Sidequest</a>`
3. Do the same in **Confirm signup** (that's the one a brand-new person receives).
4. Save both.

(This relies on step 5. If a link's address isn't on the Redirect URLs list, Supabase falls back to the Site URL and the link won't work.)

**Before inviting testers:** Supabase's built-in email sender only sends a few emails an hour, which is fine for you alone but not for 10 people. Later we'll connect a proper sender (Resend) under **Authentication → Emails → SMTP Settings**. Email-link sign-in for just you works without it.

### 7. Set up "Continue with Google" (step by step)

Email links work without this. Do this when you want the Google button to work.

**In Google Cloud:**

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and sign in with your Google account.
2. At the top, click the project picker → **New project**. Name it `Sidequest` → **Create**, then make sure it's selected.
3. In the search bar, open **Google Auth Platform** (in some accounts it's called **APIs & Services → OAuth consent screen**). Click **Get started**.
   - App name: `Sidequest`. User support email: your email.
   - Audience: **External**.
   - Contact email: your email. Agree to the policy → **Create**.
4. Go to **Audience**. While the app is in "Testing", only people listed under **Test users** can sign in with Google. Add your email and your testers' emails (up to 100). Later, click **Publish app** to let anyone in. Because Sidequest only asks for name and email, publishing doesn't need Google's review.
5. Go to **Clients → Create client**.
   - Application type: **Web application**. Name: `Sidequest web`.
   - **Authorized JavaScript origins**: add `https://YOUR-APP` (and `http://localhost:3000` if you run it on your computer).
   - **Authorized redirect URIs**: add `https://YOUR-REF.supabase.co/auth/v1/callback` (Supabase shows this exact address on its Google settings page – copy it from there).
   - Click **Create**. Copy the **Client ID** and **Client secret**.
6. (Optional, nicer sign-in screen) Under **Branding**, add your app's address as the home page and authorized domain.

**In Supabase:**

7. Go to **Authentication → Sign In / Providers → Google**.
8. Switch it on, paste the **Client ID** and **Client secret**, and **Save**.

Now "Continue with Google" works. The client secret lives only in Supabase – never put it in this project.

### 8. Turn on usage stats

Sidequest counts page visits with Vercel Web Analytics: no cookies, and the app removes search words and which project, client or date was opened before anything is sent (see `/privacy`).

1. In Vercel, open the **sidequest** project → **Analytics** tab.
2. Click **Enable** and confirm. The free plan is enough for testing.
3. After the next deploy, visits show up there within a few minutes. People whose browser sends Do Not Track or Global Privacy Control aren't counted.

### 9. Try it

Open `https://YOUR-APP`. You'll land on the sign-in page. Sign in with an email link and with Google. You should arrive at an empty Board with the Board / Clients / Timeline tabs and a Sign out button. In Supabase's **Table Editor → profiles** you'll see one row for you.

To add it to your phone's home screen: open the address in Safari (iPhone: Share → Add to Home Screen) or Chrome (Android: ⋮ → Add to Home screen / Install app).

---

## For developers

Needs Node.js 20.9 or newer.

```bash
npm install
cp .env.local.example .env.local   # then fill in the two values
npm run dev                         # http://localhost:3000
```

| Command | What it checks |
| --- | --- |
| `npm run build` | The app builds for production. |
| `npm run lint` | Code style and common mistakes. |
| `npm run typecheck` | TypeScript types. |
| `npm test` | All tests. The privacy test is **skipped** unless `TEST_DATABASE_URL` is set. |
| `npm run test:privacy` | Just the privacy test. |

The privacy test needs a Postgres server it can create a throwaway database on (Postgres 15 or newer). It builds a fresh database, adds a small stand-in for Supabase's `auth` schema (`tests/privacy/supabase-stand-in.sql`), applies every file in `supabase/migrations`, then checks as two different users that neither can see or touch the other's rows, and that signed-out visitors get nothing.

```bash
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres npm run test:privacy
```

On a Mac, [Postgres.app](https://postgresapp.com) is the easiest way to get a local Postgres. With Docker and the Supabase CLI, `supabase start` also works (use the database URL it prints).

### Database rules in short

- Every table: UUID `id`, `user_id`, `created_at`, `updated_at` (set by a trigger), `deleted_at` (soft delete).
- Row Level Security on every table, with one owner-only rule per action: `user_id = auth.uid()`.
- Signed-out (`anon`) visitors have no table access at all.
- Links between rows (project → client, item → project, exception → item) must belong to the same user.
- All tables are in the `supabase_realtime` publication.
- A trigger creates a `profiles` row when someone signs up, saving their device's time zone if the email-link sign-up provided one (otherwise UTC, editable later).
- No sample data, anywhere.

### Offline in short

- `public/sw.js` fetches pages fresh when online (giving up after 4 seconds) and saves them; offline it serves the saved copy, and pages for any project/date/client share one saved copy. Pages never opened show a short "You're offline" note. Sign-in pages are never saved, and signing out or deleting the account clears saved pages.
- The service worker only runs in production builds (`npm run build && npm start`), not in `npm run dev`.
- Bump `VERSION` in `public/sw.js` to throw away everything saved by an older version.
