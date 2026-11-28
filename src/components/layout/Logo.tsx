import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 rounded-lg" aria-label="PayLink home">
      <svg aria-hidden="true" viewBox="0 0 32 32" className="h-8 w-8">
        <defs>
          <linearGradient id="pl-logo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9945FF" />
            <stop offset="1" stopColor="#14F195" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="30" height="30" rx="9" fill="none" stroke="url(#pl-logo)" strokeWidth="2" />
        <path
          d="M12 19.5l-1.8 1.8a3.2 3.2 0 01-4.5-4.5l3.6-3.6a3.2 3.2 0 014.5 0M20 12.5l1.8-1.8a3.2 3.2 0 014.5 4.5l-3.6 3.6a3.2 3.2 0 01-4.5 0M13 19l6-6"
          fill="none"
          stroke="url(#pl-logo)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <span className="text-lg font-semibold tracking-tight text-ink">PayLink</span>
    </Link>
  );
}
