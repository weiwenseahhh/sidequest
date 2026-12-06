/**
 * The 8 client colours. The database stores only the number (0-7); the
 * actual colours live in globals.css (--client-0 ... --client-7) so they can
 * change for dark mode.
 */
export const CLIENT_COLOR_COUNT = 8;

export const CLIENT_COLOR_NAMES = [
  "Blue",
  "Teal",
  "Green",
  "Violet",
  "Pink",
  "Clay",
  "Olive",
  "Slate",
] as const;

/** CSS colour for a client colour number, e.g. clientColor(2) -> "var(--client-2)". */
export function clientColor(index: number) {
  const safe = ((Math.trunc(index) % CLIENT_COLOR_COUNT) + CLIENT_COLOR_COUNT) % CLIENT_COLOR_COUNT;
  return `var(--client-${safe})`;
}
