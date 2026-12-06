/**
 * Only allow redirects to pages inside this app ("/board"), never to another
 * website ("https://evil.example" or "//evil.example").
 */
export function safeNextPath(next: string | null | undefined, fallback = "/board") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  return next;
}
