import { explorerAddressUrl } from "@/lib/explorer";

const programId = process.env.NEXT_PUBLIC_PAYLINK_PROGRAM_ID ?? "";

export function Footer() {
  return (
    <footer className="border-t border-hairline">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>Devnet only. Test tokens, no real money.</p>
        <div className="flex gap-4">
          {programId && (
            <a className="hover:text-ink" href={explorerAddressUrl(programId)} target="_blank" rel="noopener noreferrer">
              Program on Explorer ↗
            </a>
          )}
          <a className="hover:text-ink" href="https://github.com/sajjadh09/PayLink" target="_blank" rel="noopener noreferrer">
            Source on GitHub ↗
          </a>
        </div>
      </div>
    </footer>
  );
}
