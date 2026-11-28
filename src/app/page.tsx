import { ExampleInvoice } from "@/components/landing/ExampleInvoice";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { TrustSection } from "@/components/landing/TrustSection";
import { ButtonLink } from "@/components/ui/Button";

export default function HomePage() {
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-10 pt-12 sm:px-6 lg:grid-cols-2 lg:pt-20">
        <div className="fade-in">
          <span className="inline-flex rounded-full border border-hairline bg-raised px-3 py-1 text-xs text-muted">
            Built on Solana · Devnet demo
          </span>
          <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Get paid by anyone, anywhere, <span className="text-gradient">in seconds.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            Freelancers in emerging markets lose days and 3 to 10% of every payment to wires and blocked processors.
            PayLink turns an invoice into one link your client pays in USDC.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/create" size="lg">
              Create an invoice
            </ButtonLink>
            <ButtonLink href="/pay" size="lg" variant="secondary">
              Pay an invoice
            </ButtonLink>
          </div>
        </div>
        <div className="flex justify-center lg:justify-end">
          <ExampleInvoice />
        </div>
      </section>

      <HowItWorks />
      <TrustSection />

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="gradient-border flex flex-col items-start gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <h2 className="text-xl font-semibold sm:text-2xl">Have an invoice code?</h2>
            <p className="mt-1 text-sm text-muted">Type it in instead of clicking a link. Codes look like PL-XXXX-XXXX.</p>
          </div>
          <ButtonLink href="/pay" variant="secondary">
            Look up a code
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
