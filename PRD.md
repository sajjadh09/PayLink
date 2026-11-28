# PayLink Product Requirements Document

> Markdown copy of `PayLink_PRD.docx` v2.0. This is the single source of truth. If any other file or build prompt disagrees with it, this PRD wins.

*Version 2.0 \| 28 November 2026 \| Dev3pack Global Hackathon, Solana track*

Purpose of this document: it is the single source of truth for building PayLink. Give it to the AI builder together with the Build Prompts document. Where the two disagree, this PRD wins.

## 1. Overview

One-liner: PayLink lets freelancers and merchants in emerging markets get paid by anyone, anywhere, in seconds and for pennies, using a shareable invoice link backed by a Solana program.

### The problem

Freelancers in Nigeria, Kenya, Ghana, South Africa, Brazil and similar markets serve clients abroad, but getting paid is painful. International processors often block or restrict their accounts, wires and remittances take 3-10% in fees and days to arrive, and local currency volatility erodes income while money is in transit.

### The solution

A freelancer prices an invoice in local currency. PayLink converts it to a fixed USDC amount, records the invoice in a Solana program, and gives the freelancer a link, a short code and a QR code. The client opens the link, reviews exactly what they are paying, and pays with a Solana wallet. The program transfers USDC straight to the freelancer, marks the invoice paid and updates the freelancer's on-chain payment record. A receipt with Explorer links is available instantly.

### Personas

- Ada, freelance designer in Lagos: invoices clients in naira-equivalent, wants fast, cheap, provable payment.

- Daniel, client in Berlin: has a Solana wallet, wants to be sure the link is genuine and the amount is correct before signing.

- Hackathon judge: has minutes, wants a working demo, a verifiable program on devnet and a clear story.

## 2. Hackathon context and compliance

Event: Dev3pack Global Hackathon, 27 to 29 November 2026, online or at build stations. The event site says to plan to submit on Sunday 29 November. The exact cutoff time and timezone are NOT confirmed. Check the participant dashboard now and plan to submit at least two hours early.

| **Requirement**                                                          | **Source**          | **How PayLink meets it**                                               | **Status** |
|--------------------------------------------------------------------------|---------------------|------------------------------------------------------------------------|------------|
| Project name and short description                                       | Solana track page   | README and submission form                                             | Planned    |
| Unique Solana program in Rust, deployed to devnet at minimum             | Solana track page   | Anchor program 'paylink', built and deployed with Solana Playground    | Planned    |
| Deployment address(es) in the README                                     | Solana track page   | README Deployment section with Explorer links                          | Planned    |
| Public GitHub repo with README and setup instructions                    | Solana track page   | Public repo, MIT licence, Windows setup steps                          | Planned    |
| Demo video under 3 minutes and a live demo link                          | Solana track page   | Vercel deployment plus a 2:30 recorded demo                            | Planned    |
| Bonus: consistent, considerable use of Solana libraries and SDKs         | Solana track page   | Anchor, web3.js, spl-token, wallet-adapter, in TypeScript and Rust     | Planned    |
| Open source and uses Solana                                              | Dev3pack event info | Public repo, Solana program and client                                 | Planned    |
| AI tools allowed if you can explain what you built                       | Dev3pack event info | Team reads every file; architecture notes in README                    | Planned    |
| Local track: Dev3pack Nigeria (\$500, top 1)                             | Track list          | Nigerian freelancer story; choose this track at submission if eligible | Verify     |
| Eligibility (Dev3pack describes itself as a Solana university hackathon) | Dev3pack site       | Confirm eligibility and team details in the dashboard                  | Verify     |

Other tracks on the page (Pollar payments, Supabase, AI sponsors) are not targeted. Supabase is dropped because PayLink has no database. If time remains after everything else passes, read the Pollar requirements and decide; do not start it otherwise.

## 3. Goals, non-goals and success metrics

### Goals

- G1: a complete, reliable create, pay, confirm, receipt flow on Solana devnet.

- G2: an on-chain freelancer payment record that anyone can verify on Explorer.

- G3: a polished UI with a distinct blockchain visual identity.

- G4: every submission requirement met with time to spare.

### Non-goals

- Mainnet, custody of funds, KYC, or any real fiat off-ramp.

- A database, accounts, email login or embedded wallets.

- Escrow, milestone payments, recurring invoices, Blinks, Telegram or WhatsApp bots.

- A native mobile app.

### Success metrics

- The full flow succeeds 10 times in a row on a clean browser profile.

- Payment shows as confirmed in the UI within about 10 seconds of the wallet signature on devnet.

- No console errors or raw error text anywhere on the demo path.

- Layout works at 360px width and at desktop width.

- Demo video is under 3 minutes (target 2:30).

## 4. Scope

| **Priority** | **Items**                                                                                                                                                                                                                                                                                          |
|--------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| P0 Must      | Wallet connect; create invoice with live FX to USDC; on-chain invoice and profile; link, code and QR; checkout with transaction preview; pay_invoice; live confirmation; receipt; dashboard with cancel; public profile; code lookup; devnet help page; blockchain-style UI; README; Vercel deploy |
| P1 Should    | Simulated cash-out preview (clearly labelled); print/save-as-PDF receipt; WhatsApp and Telegram share links; network status pill; skeleton loaders and tasteful animation                                                                                                                          |
| P2 Could     | Pollar or another sponsor integration; Blink metadata. Only after every P0 and P1 gate passes                                                                                                                                                                                                      |
| Out          | Everything in Non-goals                                                                                                                                                                                                                                                                            |

## 5. User flows

### Freelancer: create an invoice

- 1\. Connect wallet. If the wallet has no devnet SOL, show the help page link.

- 2\. Enter amount, currency, description, validity. See the live rate and the final USDC amount.

- 3\. Enter a display name if no profile exists yet.

- 4\. Sign one transaction. Wait for confirmation.

- 5\. Receive the share panel: link, code, QR, copy and share buttons.

### Client: pay an invoice

- 1\. Open the link or type the code on /pay.

- 2\. Review freelancer name and address, description, amounts, expiry, and the 'verify on-chain' links.

- 3\. Connect wallet. See balance checks and the transaction preview.

- 4\. Sign. Watch the timeline move to Confirmed on Solana.

- 5\. Land on the success state with a link to the receipt.

### Verification (anyone)

- Open /u/\[wallet\] to see the freelancer's on-chain record, or /receipt/\[code\] to see a payment with Explorer links.

## 6. Functional requirements

| **ID** | **Requirement**                                                                                                                                                          | **Priority** |
|--------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|
| FR-01  | Connect Phantom or Solflare on devnet. Show address, SOL and USDC balances. Warn on the wrong network.                                                                   | P0           |
| FR-02  | Freelancer sets a display name (max 32 characters), stored on-chain in the profile created with the first invoice.                                                       | P0           |
| FR-03  | Create-invoice form: amount, currency (NGN, KES, GHS, ZAR, BRL, USD), description (max 80), validity (1 hour, 24 hours default, 7 days).                                 | P0           |
| FR-04  | Live FX through /api/fx, cached 60 seconds, with a fallback rate table labelled 'indicative'. USDC amount rounded UP to the nearest cent. Minimum 0.10 USDC.             | P0           |
| FR-05  | Show the rate used and the final USDC amount before signing. The USDC amount is final once the invoice is created.                                                       | P0           |
| FR-06  | One transaction signed by the freelancer: idempotent creation of the freelancer's USDC token account, initialize_profile if the profile is missing, then create_invoice. | P0           |
| FR-07  | Generate an 8-character invoice code client-side from the safe alphabet. On collision regenerate and retry up to 3 times.                                                | P0           |
| FR-08  | Share panel after confirmation: link /pay/CODE, display code PL-XXXX-XXXX, QR code, copy buttons. WhatsApp and Telegram share links are P1.                              | P0           |
| FR-09  | /pay/\[code\] reads the invoice from chain: freelancer name, short address, description, local and USDC amounts, expiry countdown, status.                               | P0           |
| FR-10  | Transaction preview: exact USDC leaving the wallet and the recipient. Nothing else is requested from the wallet.                                                         | P0           |
| FR-11  | Pay with pay_invoice. UI states: idle, checking balances, awaiting signature, sending, confirming, paid, failed.                                                         | P0           |
| FR-12  | If the payer lacks USDC or SOL, state exactly what is missing and link to /help/devnet.                                                                                  | P0           |
| FR-13  | Block payment when the invoice is expired, cancelled or already paid, with a clear message.                                                                              | P0           |
| FR-14  | After the transaction, re-read the invoice from chain and confirm status Paid and the expected payer before showing success.                                             | P0           |
| FR-15  | /receipt/\[code\]: details, payer, timestamps, Explorer links for the create transaction, pay transaction and invoice account. Print/save as PDF is P1.                  | P0           |
| FR-16  | /dashboard: the connected freelancer's invoices read from chain, status filters, totals, cancel for Pending invoices.                                                    | P0           |
| FR-17  | /u/\[wallet\]: name, join date, completed payments, total received, recent paid invoices, 'Verify on-chain' link.                                                        | P0           |
| FR-18  | /pay: invoice-code lookup accepting any case, with or without dashes and the PL prefix.                                                                                  | P0           |
| FR-19  | /help/devnet: how to get devnet SOL and devnet USDC, with links to the official faucets.                                                                                 | P0           |
| FR-20  | Header network pill showing Devnet and the current slot from /api/health.                                                                                                | P1           |
| FR-21  | Cash-out preview panel (USDC to local bank, fee breakdown), labelled 'Simulated'.                                                                                        | P1           |
| FR-22  | Friendly handling of every failure: wallet rejection, RPC timeout, insufficient funds, expired, unknown code.                                                            | P0           |
| FR-23  | Responsive from 360px, keyboard accessible, respects reduced motion.                                                                                                     | P0           |
| FR-24  | README with deployment addresses and setup, plus a demo script.                                                                                                          | P0           |

## 7. Decisions that shape the design

- No database. The chain is the source of truth. The invoice code is a PDA seed, so a code alone is enough to find an invoice.

- USDC amount is fixed at invoice creation, so the client always pays a known amount and FX volatility cannot surprise either side.

- The program only accepts the USDC mint, so every counted payment is real USDC.

- A payer cannot be the freelancer, so self-payment cannot inflate the record. A determined person can still use two wallets. The profile is therefore labelled 'on-chain payment record', not a trust score.

- The program is built and deployed with Solana Playground in the browser so the whole project stays on Windows. Solana's official docs say local program development on Windows requires WSL, which the team is not using.

## 8. On-chain specification (Anchor program 'paylink')

Amounts are USDC base units (6 decimals). Timestamps are Unix seconds from the Clock sysvar. Text fields are UTF-8.

### Account: FreelancerProfile (PDA, seeds: 'profile', authority)

| **Field**       | **Type**        | **Notes**                        |
|-----------------|-----------------|----------------------------------|
| authority       | Pubkey          | The freelancer wallet            |
| name            | String (max 32) | Display name                     |
| completed_count | u64             | Increments on each paid invoice  |
| total_received  | u64             | Sum of paid amounts, checked add |
| created_at      | i64             | Profile creation time            |
| bump            | u8              | Canonical bump                   |

### Account: Invoice (PDA, seeds: 'invoice', code)

| **Field**                         | **Type**        | **Notes**                                         |
|-----------------------------------|-----------------|---------------------------------------------------|
| freelancer                        | Pubkey          | Recipient owner                                   |
| code                              | \[u8; 8\]       | Uppercase characters from the safe alphabet       |
| mint                              | Pubkey          | Must equal the USDC constant                      |
| amount                            | u64             | USDC base units, final                            |
| local_amount                      | u64             | Local currency in minor units (x100), for display |
| local_currency                    | \[u8; 3\]       | ISO code, for example NGN                         |
| description                       | String (max 80) | Shown on checkout and receipt                     |
| status                            | enum            | Pending, Paid, Cancelled                          |
| created_at / expires_at / paid_at | i64             | paid_at is 0 until paid                           |
| payer                             | Pubkey          | Default Pubkey until paid                         |
| bump                              | u8              | Canonical bump                                    |

Safe invoice-code alphabet: 23456789ABCDEFGHJKMNPQRSTUVWXYZ (no 0, 1, I, L, O). Display format: PL-XXXX-XXXX.

### Instructions

| **Instruction**                                                                     | **Signer** | **Checks and effects**                                                                                                                                                                                                                                                                                                                                               |
|-------------------------------------------------------------------------------------|------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| initialize_profile(name)                                                            | freelancer | Creates the profile PDA. Name length max 32. Fails if it already exists.                                                                                                                                                                                                                                                                                             |
| create_invoice(code, amount, local_amount, local_currency, description, expires_at) | freelancer | Profile must exist for this signer. amount \> 0. expires_at \> now. description max 80. code valid. mint equals the USDC constant. Creates the invoice PDA with status Pending.                                                                                                                                                                                      |
| cancel_invoice                                                                      | freelancer | Invoice freelancer must equal signer and status must be Pending. Sets Cancelled.                                                                                                                                                                                                                                                                                     |
| pay_invoice                                                                         | payer      | Status Pending. now \<= expires_at. payer != freelancer. Payer token account: owner is payer, mint is invoice mint. Destination token account: owner is invoice freelancer, mint is invoice mint. Transfer exactly amount with transfer_checked. Set status Paid, paid_at, payer. Profile: completed_count + 1, total_received + amount (checked). Emit InvoicePaid. |

### Errors

InvalidAmount, InvalidExpiry, DescriptionTooLong, NameTooLong, InvalidCode, InvalidMint, InvoiceNotPending, InvoiceExpired, SelfPayment, Unauthorized, InvalidTokenAccount, MathOverflow.

### Event

InvoicePaid { invoice, freelancer, payer, amount, paid_at }.

### Constants

USDC mint: the devnet USDC address must be taken from Circle's official developer documentation. It must not be guessed or copied from memory. It lives in one program constant and one environment variable (NEXT_PUBLIC_USDC_MINT).

## 9. Application architecture

- Next.js (App Router), TypeScript strict, Tailwind, deployed on Vercel.

- @solana/web3.js, @solana/spl-token, wallet-adapter (Phantom, Solflare), Anchor TypeScript client matched to the IDL format that Solana Playground produces.

- QR code library, a small unit-test runner (Vitest).

- No database. Reads use RPC: fetch by PDA, getProgramAccounts with a memcmp filter on the freelancer field for the dashboard and profile, getSignaturesForAddress on the invoice PDA to find the create and pay transactions for receipts.

- Reads retry with backoff. Set NEXT_PUBLIC_SOLANA_RPC_URL to a dedicated devnet RPC URL if the public endpoint rate-limits.

### Routes

| **Route**         | **Purpose**                                           |
|-------------------|-------------------------------------------------------|
| /                 | Landing page: problem, how it works, call to action   |
| /create           | Create invoice (freelancer)                           |
| /dashboard        | Freelancer invoices, totals, cancel, cash-out preview |
| /pay              | Invoice-code lookup                                   |
| /pay/\[code\]     | Checkout                                              |
| /receipt/\[code\] | Receipt                                               |
| /u/\[wallet\]     | Public on-chain profile                               |
| /help/devnet      | Get test SOL and USDC                                 |
| /api/fx           | FX rate proxy with cache and fallback                 |
| /api/health       | RPC check and current slot                            |

### Environment variables

| **Name**                       | **Value**                                                                                 |
|--------------------------------|-------------------------------------------------------------------------------------------|
| NEXT_PUBLIC_CLUSTER            | devnet                                                                                    |
| NEXT_PUBLIC_SOLANA_RPC_URL     | Devnet RPC URL                                                                            |
| NEXT_PUBLIC_PAYLINK_PROGRAM_ID | Program ID from Playground after deploy                                                   |
| NEXT_PUBLIC_USDC_MINT          | Devnet USDC mint from Circle's docs                                                       |
| FX_API_URL (optional)          | Free no-key FX endpoint. Confirm it is still available; the fallback table covers failure |

## 10. UI and UX specification

Direction: a dark, neon-on-black blockchain aesthetic that still reads as a trustworthy payments product. Numbers, addresses and codes are monospace. Everything verifiable has a visible 'verify on-chain' path.

### Visual system

| **Token**  | **Value**                                                                                                   |
|------------|-------------------------------------------------------------------------------------------------------------|
| Background | \#05060A base, \#0B0D14 raised; faint grid or mesh with soft neon glow                                      |
| Surface    | Glass cards: \#11141D at about 60% opacity, backdrop blur, hairline border rgba(255,255,255,0.08)           |
| Text       | \#F4F5FA primary, \#8B90A7 muted                                                                            |
| Accent     | Purple \#9945FF to green \#14F195 gradient (Solana colours) for primary actions, highlights and focus rings |
| Status     | Success \#14F195, warning \#FFB020, danger \#FF4D6A                                                         |
| Fonts      | Space Grotesk for UI; JetBrains Mono for addresses, amounts, codes (via next/font)                          |
| Shape      | 12 to 16px radius cards, pill badges, 1px gradient borders on key cards                                     |

### Signature components

- Address chip: first 4 and last 4 characters, copy button, Explorer link.

- Verified-on-Solana badge: appears on paid invoices and profile stats, links to Explorer.

- Transaction timeline: Created, Awaiting payment, Confirming, Confirmed on Solana, with a pulsing node on the active step.

- Amount display: large mono numerals with a subtle count-up; local amount and USDC shown together.

- Network pill: Devnet plus live slot.

- Skeleton shimmer for loading; empty states with a clear next action.

- Invoice card on checkout styled like a ledger entry: label and value rows, divider, hash-style footer.

### Motion and accessibility

- Motion is short (150 to 300ms) and purposeful. Provide a prefers-reduced-motion fallback.

- Text contrast meets WCAG AA on the dark background. Visible focus rings. Full keyboard use. Labels on all inputs.

- Mobile first: single column under 640px, large tap targets, sticky pay button on checkout.

### Tone of copy

Plain and calm. No jargon in the client flow ('Pay 100.00 USDC to Ada Designs'), with technical detail one click away. Errors say what happened and what to do next.

## 11. Non-functional requirements

- Performance: first load under 3 seconds on a normal connection; no layout shift on checkout.

- Reliability: every RPC call retried with backoff; every failure has a visible, friendly state; double-submit prevented.

- Security: no private keys anywhere; wallet only asked to sign the single instruction shown in the preview; strict TypeScript; user text never rendered as HTML.

- Privacy: no personal data stored off-chain; the description and name are public on-chain, and the UI says so before signing.

- Compatibility: Chrome, Edge and Brave on Windows with Phantom or Solflare. Mobile layout is responsive, but connecting a wallet on a phone requires the wallet app's in-app browser, so the demo runs on desktop.

## 12. Trust and security

| **Threat**                         | **Mitigation**                                                                                                                                                |
|------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Phishing links                     | Public on-chain profile, code lookup instead of clicking, QR from a separate device, one consistent domain, checkout always shows freelancer name and address |
| Wrong amount or recipient          | Program enforces recipient, mint and exact amount; the app shows a transaction preview before signing                                                         |
| Double payment or replay           | Invoice status flips to Paid in the same transaction; a second payment fails                                                                                  |
| Fake token                         | Program accepts only the USDC mint constant                                                                                                                   |
| Self-payment to inflate the record | Program rejects payer equal to freelancer; record is labelled 'on-chain payment record'                                                                       |
| Stale or wrong FX                  | USDC amount fixed at creation; rate used is shown; fallback labelled indicative                                                                               |
| RPC outage or rate limit           | Retry with backoff, friendly retry state, optional dedicated RPC                                                                                              |
| Injected text in description       | React escaping only, no raw HTML, length limits enforced on-chain and in the form                                                                             |
| Key leakage                        | No keys in code or repo; .gitignore covers env and keypair files; never paste a keypair into any AI chat                                                      |

## 13. Windows-only development environment

- Install: Node.js LTS (20.9 or newer), Git for Windows, VS Code, PowerShell (built in).

- Browser: Chrome, Edge or Brave with Phantom or Solflare set to devnet.

- Solana program: build and deploy in Solana Playground in the browser. No WSL, Ubuntu, Docker or Rust toolchain is installed.

- Accounts: GitHub (public repo), Vercel, a Playground wallet (stored in browser storage, so back up the keypair privately and never share it).

- If Playground cannot build something the program needs, stop and report it. Do not switch the team to WSL without deciding as a team.

## 14. Testing and acceptance

### Program tests (run in Playground)

- T1: initialize_profile succeeds and stores name.

- T2: create_invoice succeeds with correct stored values.

- T3: zero amount fails. T4: past expiry fails. T5: wrong mint fails. T6: duplicate code fails.

- T7: cancel by non-owner fails. T8: cancel by owner succeeds.

- T9: pay_invoice moves exactly the amount, sets Paid, updates profile counters.

- T10: second payment fails. T11: expired invoice fails. T12: cancelled invoice fails.

- T13: payer equal to freelancer fails. T14: wrong destination token account fails. T15: payer with too little USDC fails and nothing changes.

### Application tests

- Unit tests: invoice code generation and parsing, USDC rounding (round up to cent), FX conversion, PDA derivation, amount formatting.

- Manual end-to-end checklist AC-1 to AC-10 below, run on a clean browser profile.

### Acceptance checklist

- AC-1 Create an invoice in each of the six currencies; USDC math is correct to the cent.

- AC-2 The invoice account exists on devnet with the right values.

- AC-3 A funded second wallet pays it; USDC lands in the freelancer's token account.

- AC-4 UI shows Paid within about 10 seconds; the receipt links all open correctly.

- AC-5 Paying again, paying after expiry, and paying a cancelled invoice are all blocked with clear messages.

- AC-6 A wallet with no USDC gets clear guidance, not an error.

- AC-7 /u/\[wallet\] numbers match the on-chain profile.

- AC-8 Code lookup works with lower case and with or without dashes.

- AC-9 Rejecting the wallet signature leaves the app in a clean state.

- AC-10 The whole flow works on the deployed Vercel URL, not only on localhost.

## 15. Delivery timeline

Total planned effort is about 14 hours of focused work with buffer. Because the deadline is tomorrow, apply the cut rules without debate.

| **Phase**             | **Work**                                                                         | **Timebox** | **Gate**              |
|-----------------------|----------------------------------------------------------------------------------|-------------|-----------------------|
| A Setup               | Eligibility and cutoff check, accounts, wallet, devnet SOL and USDC, public repo | 0.5 h       | Funded wallets        |
| B Program             | Write, build, test and deploy in Playground; capture ID and IDL                  | 2.5 h       | T1-T15 pass, deployed |
| C Foundation          | Scaffold, design system, chain library, wallet                                   | 2.5 h       | Builds, health OK     |
| D Core flow           | FX, create invoice, checkout, pay, receipt                                       | 4 h         | AC-1 to AC-5          |
| E Trust and dashboard | Dashboard, profile, code lookup, help page                                       | 1.5 h       | AC-6 to AC-9          |
| F Polish and QA       | P1 items, error states, mobile, full checklist                                   | 2 h         | AC-1 to AC-10         |
| G Ship                | Vercel, README, demo video, submission                                           | 2 h         | Submitted early       |

Cut rules: if Phase D is not finished by the halfway point, drop all P1 items. Freeze features 6 hours before the cutoff. Record the video 3 hours before. Submit 2 hours before.

## 16. Risks

| **Risk**                                       | **Likelihood** | **Mitigation**                                                                                                                |
|------------------------------------------------|----------------|-------------------------------------------------------------------------------------------------------------------------------|
| Deadline is tomorrow                           | Certain        | Scope cut to P0, no database, no embedded wallet, strict cut rules                                                            |
| Playground cannot build the program as written | Medium         | Keep the program to a single file with anchor-lang and anchor-spl; test early in Phase B; simplify before the app work starts |
| IDL format mismatch with the client library    | Medium         | Inspect the IDL, then pin a matching Anchor client version                                                                    |
| Devnet RPC rate limits or outages              | Medium         | Retry with backoff; use a dedicated devnet RPC; keep a recorded demo as backup                                                |
| Devnet USDC faucet limits                      | Medium         | Fund demo wallets before recording; keep spare funded wallets                                                                 |
| Eligibility or cutoff misunderstood            | Unknown        | Check the dashboard in Phase A                                                                                                |
| AI-generated code the team cannot explain      | Medium         | Read each file after each prompt; README has an architecture section                                                          |

## 17. Submission package and demo script

- Public GitHub repo with README (name, description, problem, solution, architecture, program ID and Explorer links, Windows setup steps, demo steps).

- Live demo link (Vercel) and demo video under 3 minutes.

- Track selection: Solana Best App Overall, plus the Dev3pack Nigeria local track if eligible.

### Demo script (target 2:30)

| **Time**  | **Content**                                                                                                               |
|-----------|---------------------------------------------------------------------------------------------------------------------------|
| 0:00-0:20 | The problem in one story: Ada, a designer in Lagos, loses days and several percent of a payment to a foreign client.      |
| 0:20-0:55 | Ada creates an invoice in naira, sees the USDC amount, signs once, and gets the link, code and QR.                        |
| 0:55-1:40 | Daniel opens the link, reviews the preview, pays, and watches the timeline reach Confirmed on Solana.                     |
| 1:40-2:05 | Receipt with Explorer links, then Ada's public on-chain profile updating.                                                 |
| 2:05-2:30 | Technical close: the Rust program, its devnet address, the checks it enforces, and what is next (real off-ramp, mainnet). |

## 18. Open items to confirm

- Exact submission cutoff time and timezone (dashboard).

- Eligibility for the Dev3pack Nigeria local track.

- Devnet USDC mint address (Circle's official docs).

- Current Anchor version and supported crates in Solana Playground.

- A free FX endpoint that works without a key; otherwise rely on the labelled fallback table.
