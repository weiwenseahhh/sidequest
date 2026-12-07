import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Sidequest stores, who can see it, and how to export or delete it.",
};

const UPDATED = "7 December 2026";

/** The privacy page, in plain language. Open to everyone, signed in or not. */
export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:py-12">
      <Link href="/board" className="tap mb-6 gap-2 font-heading text-lg font-semibold text-text no-underline">
        <Logo className="size-7" />
        Sidequest
      </Link>

      <h1 className="font-heading text-3xl font-semibold tracking-tight">Privacy</h1>
      <p className="mt-2 text-muted">Last updated {UPDATED}.</p>

      <div className="mt-6 rounded-xl border border-line bg-surface p-4 sm:p-5">
        <h2 className="font-heading text-lg font-semibold">The short version</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Your projects, clients and dates are yours. Only you can see them.</li>
          <li>We never sell your data, and there are no ads.</li>
          <li>We count page visits to improve the app, without cookies and without knowing who you are.</li>
          <li>You can download everything, or delete your account, at any time in Settings.</li>
        </ul>
      </div>

      <Part title="What Sidequest stores">
        <p>To sign you in:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Your email address.</li>
          <li>
            If you sign in with Google: the name and profile picture link on your Google account. Sidequest
            doesn&apos;t show the picture or use it for anything.
          </li>
        </ul>
        <p>What you put in:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Your settings: currency, the stages new projects start with, your own stage templates, your time zone.</li>
          <li>Clients, including any contact details you add for them.</li>
          <li>Projects: stages, notes, links, fees, invoice dates and whether you&apos;ve been paid.</li>
          <li>Dates: deadlines, sessions, shows, questions you&apos;re waiting on, and their notes.</li>
        </ul>
        <p>
          Only add contact details for your clients that you&apos;re allowed to keep, the same as you would in your
          phone&apos;s contacts.
        </p>
      </Part>

      <Part title="Where it's kept">
        <p>
          Your data is stored by <strong>Supabase</strong>, the database and sign-in service Sidequest uses. The app
          itself is run by <strong>Vercel</strong>. Both are well-known companies that look after data for many apps
          and only use it to provide their service to us.
        </p>
        <p>
          A copy is also kept on each device you use, so Sidequest works with bad or no signal. Signing out removes it
          from that device.
        </p>
      </Part>

      <Part title="Who can see it">
        <p>
          Only you. The database itself checks every request and only hands over rows that belong to the signed-in
          account, so other people using Sidequest can&apos;t see or change anything of yours.
        </p>
        <p>
          The person who runs Sidequest can technically reach the database to keep it working, but won&apos;t look
          at your projects or clients unless you ask for help with a problem and say it&apos;s okay.
        </p>
      </Part>

      <Part title="Usage stats">
        <p>
          To learn which parts of the app are used, Sidequest counts page visits with{" "}
          <strong>Vercel Web Analytics</strong>. It uses no cookies, and isn&apos;t able to follow you from one day
          to the next or across other websites.
        </p>
        <p>
          Before a visit is counted, Sidequest removes anything personal from the page address: your search words,
          and which project, client or date you opened. So a visit is counted as &ldquo;a project page&rdquo;, never
          as a particular project. Besides the page, Vercel sees the rough country, the type of device and browser,
          and the website you came from.
        </p>
        <p>
          If your browser is set to <strong>Do Not Track</strong> or <strong>Global Privacy Control</strong>, nothing
          is counted at all.
        </p>
      </Part>

      <Part title="Cookies">
        <p>
          One kind only: the cookie that keeps you signed in. Sidequest also remembers a few display choices on your
          device (for example which client the Board is filtered to). There are no advertising or tracking cookies.
        </p>
      </Part>

      <Part title="Never sold">
        <p>
          Your data is never sold, rented or shared for advertising. It isn&apos;t used to train AI. It&apos;s only
          used to run Sidequest for you.
        </p>
      </Part>

      <Part title="Download or delete it">
        <p>
          In <strong>Settings</strong>, <strong>Export your data</strong> downloads everything: one complete file,
          or spreadsheets of your projects, dates and clients.
        </p>
        <p>
          <strong>Delete my account</strong>, also in Settings, permanently deletes your account and every client,
          project, date and template in it, on every device. It can&apos;t be undone, so export first if you might
          want your data later.
        </p>
      </Part>

      <Part title="Changes and questions">
        <p>
          If this page changes in a way that matters, the date at the top changes and the app will point it out. Questions about your
          data? Ask the person who invited you to Sidequest.
        </p>
      </Part>
    </main>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 space-y-3">
      <h2 className="font-heading text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
