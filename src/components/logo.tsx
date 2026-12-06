/** The Sidequest mark: a pennant on a warm yellow tile. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <rect width="64" height="64" rx="14" fill="#F5B83D" />
      <rect x="19" y="13" width="5" height="39" rx="2.5" fill="#1C1B19" />
      <path d="M24 15h21.5c1.6 0 2.4 1.9 1.3 3L41 24l5.8 6c1.1 1.1.3 3-1.3 3H24z" fill="#1C1B19" />
    </svg>
  );
}
