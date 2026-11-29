## STATUS

- **Done:** Prompt 7 verified by the developer (a second wallet paid a real invoice on the public checkout); implemented `/receipt/[code]` and the read-only `/u/[wallet]` profile/trust features; updated submission documentation.
- **Skipped:** Prompt 9 dashboard and cash-out preview remain out of scope; Vercel deployment and video recording need a deployment/video workflow. Receipt/profile visuals and browser print were not tested because browser tools were prohibited.
- **Blocked:** Production curl smoke test could not start because port 3001 was already occupied. Left the existing listener untouched and did not retry.
- **Vercel environment:** Node.js 22.x. Required: `NEXT_PUBLIC_CLUSTER=devnet`, `NEXT_PUBLIC_SOLANA_RPC_URL=https://api.devnet.solana.com` (or dedicated Devnet RPC), `NEXT_PUBLIC_PAYLINK_PROGRAM_ID=57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB`, `NEXT_PUBLIC_USDC_MINT=4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`. Optional: `FX_API_URL=https://open.er-api.com/v6/latest/USD`.
- **Decision made independently:** Prompt 10 is the safer short addition than Prompt 9's wallet-specific dashboard and cancellation transaction, so I implemented the read-only profile and trust panel only. The profile lists paid invoices only. The checked-in Rust `declare_id!` placeholder was left untouched; README calls out that it must be synchronized in Solana Playground before rebuilding.

# PayLink Development Plan

Deadline: Sunday 29 November 2026 (exact cutoff time and timezone to be confirmed in the Dev3pack dashboard). Plan to submit at least two hours early.

Scope: PRD P0 and P1 only. P2 only after every P0 and P1 gate passes.

## Phases

| Phase | Work | Prompts | Timebox | Gate | Status |
|-------|------|---------|---------|------|--------|
| A Setup | Cutoff and eligibility check, wallets, devnet SOL and USDC, public repo | M0 (manual) | 0.5 h | Funded wallets, repo created | Done |
| B Program | Write, build, test and deploy in Solana Playground; save program ID and IDL | 1 + M1 | 2.5 h | T1 to T15 pass, deployed | Done: T1 to T15 pass, deployed `57rPQ2...` |
| C Foundation | Scaffold, design system, chain library, wallet | 2, 3, 4, 5 | 2.5 h | App builds, health OK, wallet connects | Done: Prompts 2-5 verified; Prompt 5 gate confirmed, including wallet balances and hydration fix |
| D Core flow | FX, create invoice, checkout, pay, receipt | 6, 7, 8 | 4 h | AC-1 to AC-5 | Prompt 6 and 7 gates verified; public receipt route implemented and passes automated checks; browser/print verification skipped by sprint restriction |
| E Trust and dashboard | Dashboard, public profile, code lookup, help page | 9, 10 | 1.5 h | AC-6 to AC-9 | Prompt 10 public profile and checkout trust features implemented; Prompt 9 dashboard intentionally skipped; profile gate awaits manual Devnet/privacy verification |
| F Polish and QA | P1 items, error states, mobile, full checklist | 11, 12 | 2 h | AC-1 to AC-10 | Not started |
| G Ship | Vercel, README, demo video, submission | 13 + M2 | 2 h | Submitted early | README and submission scripts documented; Vercel deployment and video not performed |

## Cut rules

- If Phase D is not done by the halfway point, skip Prompt 11 (all P1 extras).
- If time is short, WhatsApp and Telegram share links are dropped first.
- Freeze features 6 hours before the cutoff. Record the video 3 hours before. Submit 2 hours before.

## Working rules

- One prompt at a time. After each prompt: a short test checklist, then stop until the developer confirms the gate.
- Commit after every passing gate. Never commit `.env` or keypair files.
- On an error: root cause first (two sentences), then the smallest fix. Do not rewrite unrelated files.

## Decisions

| Decision | Reason |
|----------|--------|
| No database (Supabase and Prisma dropped) | The chain is the source of truth; fewer moving parts for a one-day build |
| Program built in Solana Playground | Local program builds on Windows need WSL, which is not used |
| Anchor 0.29.0 in Rust, matching TS client | Playground's supported crates pin anchor-lang 0.29.0 |
| Invoice PDA seeded by the 8-character code | A code alone finds the invoice; no lookup table |
| Six currencies: NGN, KES, GHS, ZAR, BRL, USD | PRD v2 FR-03 |
| Cash-out preview on /dashboard only, labelled Simulated | PRD routes table (Prompt 11 also mentions the receipt; PRD wins) |
| Wallet network reminder instead of mismatch detection | Phantom's installed wallet-adapter API does not expose its selected network; the connected UI asks users to confirm Devnet before signing |
| Wallet-dependent header state mounts after hydration | Prevent server/client markup differences when WalletProvider restores walletName from localStorage |
| ExchangeRate-API Open Access for FX | No key required, daily rates, cache permitted, attribution required; `/api/fx` caches for 60 seconds and labels static fallback rates as indicative |
| Health polling uses a soft response | NetworkPill calls `/api/health?soft=1` to avoid browser-visible non-2xx responses; strict health checks still return 503, and RPC status is logged server-side |

## Open items

- [ ] Exact submission cutoff time and timezone
- [ ] Eligibility for the Dev3pack Nigeria local track
- [x] Devnet USDC mint from Circle's docs: `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`
- [x] Anchor version in Playground: 0.29.0
- [x] Free no-key FX source checked live: ExchangeRate-API Open Access (`open.er-api.com`); its page attributes rates and notes daily updates
- [x] Prompt 5 wallet connection, balances and hydration gate confirmed by the developer; wallet-adapter still cannot detect Phantom's selected network
- [x] Prompt 6 invoice creation verified by the developer on Devnet (`PL-66EC-QRTV`)
- [x] Health route diagnosis: server-side health calls timed out twice, then returned HTTP 200; no upstream 429 was observed. Added short retries, server-only status logging, and an HTTP-200 soft response for the pill.
- [x] Prompt 7 verified by developer: a second wallet paid a real invoice on the public checkout; other edge cases remain for checklist testing
- [ ] Prompt 10 public profile gate: manually verify on-chain stats, paid-only invoice visibility, unknown-wallet state and checkout trust links
- [x] Developer OK for best-effort in-memory FX cache and rate limit (no Redis or external service; mention in README limitations)

## Out of scope

Mainnet, custody, KYC, real fiat off-ramp, database, accounts, email login, embedded wallets, escrow, milestones, recurring invoices, Blinks, bots, native mobile app.
