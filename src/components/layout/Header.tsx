import Link from "next/link";
import { NetworkPill } from "@/components/ui/NetworkPill";
import { Logo } from "./Logo";

const NAV = [
  { href: "/create", label: "Create" },
  { href: "/pay", label: "Pay" },
  { href: "/dashboard", label: "Dashboard" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-night/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Logo />
        <div className="flex items-center gap-2 sm:order-3">
          <span className="hidden sm:inline-flex">
            <NetworkPill />
          </span>
          {/* Wallet button arrives in Prompt 5 */}
          <span
            className="inline-flex min-h-10 items-center rounded-xl border border-dashed border-hairline px-3 text-xs text-muted"
            aria-label="Wallet connection coming soon"
          >
            Wallet
          </span>
        </div>
        <nav aria-label="Main" className="w-full sm:order-2 sm:w-auto">
          <ul className="flex gap-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm text-muted hover:bg-white/5 hover:text-ink"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
