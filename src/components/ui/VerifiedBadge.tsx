type VerifiedBadgeProps = { href: string; label?: string };

/** "Verified on Solana" badge linking to Explorer. */
export function VerifiedBadge({ href, label = "Verified on Solana" }: VerifiedBadgeProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-full border border-green/40 bg-green/10 px-3 py-1 text-xs font-medium text-green hover:bg-green/20"
    >
      <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 8.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
      <span className="sr-only"> (opens Solana Explorer in a new tab)</span>
    </a>
  );
}
