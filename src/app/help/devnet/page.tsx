import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export const metadata = {
  title: "Get Devnet funds | PayLink",
  description: "How to get Solana Devnet SOL and USDC for trying PayLink.",
};

export default function DevnetHelpPage() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-green">Getting started</p>
      <h1 className="mt-3 text-3xl font-bold sm:text-4xl">Get Devnet funds</h1>
      <p className="mt-4 max-w-2xl text-muted">
        PayLink is a Devnet demo. Make sure your connected wallet is set to Solana Devnet before requesting
        or using test tokens.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Card>
          <h2 className="text-xl font-semibold">Devnet SOL</h2>
          <p className="mt-2 text-sm text-muted">
            SOL pays Solana transaction fees and account rent, including the cost of creating a token account.
          </p>
          <a
            href="https://faucet.solana.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex font-semibold text-purple-soft hover:text-ink"
          >
            Open the official Solana faucet ↗
          </a>
        </Card>
        <Card>
          <h2 className="text-xl font-semibold">Devnet USDC</h2>
          <p className="mt-2 text-sm text-muted">
            USDC is the token used to pay PayLink invoices. Select Solana Devnet in the faucet.
          </p>
          <a
            href="https://faucet.circle.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex font-semibold text-purple-soft hover:text-ink"
          >
            Open the official Circle faucet ↗
          </a>
        </Card>
      </div>

      <Card className="mt-4">
        <h2 className="text-lg font-semibold">Why both?</h2>
        <p className="mt-2 text-sm text-muted">
          SOL covers network fees and rent. USDC covers the invoice amount. These faucet tokens are for testing
          on Devnet and have no mainnet value.
        </p>
      </Card>

      <ButtonLink href="/" variant="secondary" className="mt-6">
        Back to PayLink
      </ButtonLink>
    </section>
  );
}
