"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/react";
import { asksNotToBeTracked, cleanStatsUrl } from "@/lib/rules/usage-stats";

/**
 * Privacy-friendly page counts (Vercel Web Analytics): no cookies, and only
 * a cleaned-up address is sent. See src/lib/rules/usage-stats.ts and /privacy.
 */
export function UsageStats() {
  return <Analytics beforeSend={beforeSend} />;
}

function beforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (asksNotToBeTracked({ doNotTrack: nav.doNotTrack, globalPrivacyControl: nav.globalPrivacyControl })) {
    return null;
  }
  return { ...event, url: cleanStatsUrl(event.url) };
}
