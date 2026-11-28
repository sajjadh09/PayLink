import { Card } from "@/components/ui/Card";

const STEPS = [
  {
    title: "Price it in your currency",
    body: "Enter the amount in NGN, KES, GHS, ZAR, BRL or USD. You see the rate and the exact USDC your client will pay.",
  },
  {
    title: "Share one link",
    body: "Sign once and get a link, a short PL- code and a QR code. Send it however you like.",
  },
  {
    title: "Get paid to your wallet",
    body: "Your client pays from any Solana wallet. The USDC lands in yours in seconds, with a receipt anyone can verify.",
  },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <h2 id="how-title" className="text-2xl font-semibold sm:text-3xl">
        How it works
      </h2>
      <ol className="mt-8 grid gap-4 sm:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title}>
            <Card className="h-full">
              <span className="font-mono text-sm text-green">0{i + 1}</span>
              <h3 className="mt-2 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
}
