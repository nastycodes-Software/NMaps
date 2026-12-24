/** A pin above an unfolded map: docs/logo/mark.svg, in the colour of the text. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="4 4 56 56.75" className={className} aria-hidden="true">
      <path fill="currentColor" d="M32 42.75L51 23.75L60 32.75L32 60.75L4 32.75L13 23.75Z" />
      <path fill="#ff4f1f" d="M32 37.8L22.1 27.9A14 14 0 1 1 41.9 27.9Z" />
    </svg>
  );
}
