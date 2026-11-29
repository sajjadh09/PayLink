# Hackathon submission

## 100-word project description

PayLink is a Solana based invoicing app for freelancers. A freelancer creates an invoice in local currency, reviews a fixed USDC amount, and signs one transaction to publish it on Solana Devnet. Clients open a shareable code or link, inspect the recipient and amount, connect Phantom or Solflare, and pay to the freelancer. The program validates invoice status, expiry, mint, and token accounts, transfers the amount, prevents self payment, and records the payer and timestamps on chain. Anyone can verify invoice details and transaction signatures on Explorer or save the receipt as PDF. PayLink demonstrates cross border payments without custody.

## Pre-submission checklist

- [ ] Confirm the hackathon submission cutoff, timezone, track eligibility and team details.
- [ ] Verify program `57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB` and the invoice/payment transactions on Solana Explorer with `cluster=devnet`.
- [ ] Run `npm test`, `npm run typecheck` and `npm run build` on Node.js 22.x.
- [ ] Configure the four required `NEXT_PUBLIC_*` variables in Vercel, select Node.js 22.x, and smoke-test the deployed routes and FX endpoint.
- [ ] Complete an end-to-end Devnet create and second-wallet payment; check paid, unpaid and unknown-code receipts, plus the Explorer links.
- [ ] Record and review the demo from [`DEMO_SCRIPT.md`](./DEMO_SCRIPT.md); keep it under three minutes.
- [ ] Add the actual Vercel demo URL and recorded video URL to the submission form/README after publishing.
- [ ] Check the public repository for accidental secrets; never include private keys, seed phrases or keypair files.

## 60-second spoken explanation

“PayLink helps freelancers invoice international clients without handing funds to a payment platform. Ada creates an invoice in local currency, sees the exchange quote and final USDC amount, and signs one transaction that creates the on-chain invoice. Daniel opens the public checkout, checks the recipient and exact amount, then pays from his own Solana wallet. The Anchor program validates the invoice, mint and token accounts, rejects self-payment, transfers USDC directly, and records the payer and timestamps. The receipt reads that state from Devnet and links to the create and payment transactions on Explorer. The app has no database and never holds funds. The deployed program is `57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB`. This is a Devnet demo; there is no real off-ramp.”
