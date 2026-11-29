# PayLink Architecture

Source: PRD v2.0 sections 7, 8, 9 and 12. If this file and [PRD.md](./PRD.md) disagree, the PRD wins.

## Principles

- **The chain is the source of truth.** No database or persistent application state. Every invoice, payment and profile number is read from Solana devnet; `/api/fx` keeps only an in-memory rate cache and best-effort limiter.
- **No custody.** USDC moves directly from the client's token account to the freelancer's token account inside `pay_invoice`. There is no escrow.
- **The amount is fixed at creation.** The USDC amount is final once the invoice exists, so FX movement cannot surprise either side.
- **The invoice code is the PDA seed.** A code alone is enough to find an invoice. No lookup table is needed.

## Components

### 1. Anchor program `paylink` (Rust, single `lib.rs`)

Built and deployed in Solana Playground with `anchor-lang` and `anchor-spl` 0.29.0.

**FreelancerProfile**: PDA, seeds `["profile", authority]`

| Field | Type | Notes |
|-------|------|-------|
| authority | Pubkey | The freelancer wallet |
| name | String (max 32) | Display name |
| completed_count | u64 | +1 on each paid invoice |
| total_received | u64 | Sum of paid amounts, checked add |
| created_at | i64 | Profile creation time |
| bump | u8 | Canonical bump |

**Invoice**: PDA, seeds `["invoice", code]`

| Field | Type | Notes |
|-------|------|-------|
| freelancer | Pubkey | Recipient owner |
| code | [u8; 8] | Uppercase, safe alphabet |
| mint | Pubkey | Must equal the USDC constant |
| amount | u64 | USDC base units (6 decimals), final |
| local_amount | u64 | Local currency x100, display only |
| local_currency | [u8; 3] | ISO code, e.g. NGN |
| description | String (max 80) | Public |
| status | enum | Pending, Paid, Cancelled |
| created_at / expires_at / paid_at | i64 | paid_at is 0 until paid |
| payer | Pubkey | Default until paid |
| bump | u8 | Canonical bump |

Safe code alphabet: `23456789ABCDEFGHJKMNPQRSTUVWXYZ`. Display format: `PL-XXXX-XXXX`.

**Instructions**

| Instruction | Signer | Checks and effects |
|-------------|--------|--------------------|
| initialize_profile(name) | freelancer | Creates the profile. Name max 32. Fails if it exists. |
| create_invoice(code, amount, local_amount, local_currency, description, expires_at) | freelancer | Profile exists, amount > 0, expires_at > now, description max 80, valid code, mint is USDC. Status Pending. |
| cancel_invoice | freelancer | Signer is the invoice freelancer, status Pending. Sets Cancelled. |
| pay_invoice | payer | Pending, not expired, payer is not freelancer, token accounts have correct owner and mint. `transfer_checked` of the exact amount. Sets Paid, paid_at, payer. Profile count +1 and total + amount (checked). Emits `InvoicePaid`. |

**Errors**: InvalidAmount, InvalidExpiry, DescriptionTooLong, NameTooLong, InvalidCode, InvalidMint, InvoiceNotPending, InvoiceExpired, SelfPayment, Unauthorized, InvalidTokenAccount, MathOverflow.

**Event**: `InvoicePaid { invoice, freelancer, payer, amount, paid_at }`.

### 2. Next.js app (App Router, TypeScript strict, Tailwind, Vercel)

| Route | Purpose |
|-------|---------|
| `/` | Landing page |
| `/create` | Create invoice (freelancer) |
| `/dashboard` | Freelancer invoices, totals, cancel, simulated cash-out preview |
| `/pay` | Invoice-code lookup |
| `/pay/[code]` | Checkout |
| `/receipt/[code]` | Receipt with Explorer links |
| `/u/[wallet]` | Public on-chain profile |
| `/help/devnet` | How to get devnet SOL and USDC |
| `/api/fx` | ExchangeRate-API Open Access proxy, 60 s in-memory cache, per-IP best-effort rate limit, attributed indicative fallback |
| `/api/health` | RPC check with short retries; strict requests return 503 on failure, while `?soft=1` returns HTTP 200 for the NetworkPill |

### 3. Client libraries

`@solana/web3.js`, `@solana/spl-token`, `@solana/wallet-adapter-*` (Phantom, Solflare), `@coral-xyz/anchor` pinned to match the Playground IDL, a QR code library, Vitest.

## Data flow

### Create an invoice (one transaction, signed by the freelancer)

1. The app fetches local-currency units per USD from `/api/fx` and computes USDC base units using exact integer arithmetic, rounded up to the cent, minimum 0.10 USDC (USD is treated as 1 USDC).
2. It generates an 8-character code client-side and checks that the invoice PDA is free (up to 3 retries).
3. One transaction holds: an idempotent create of the freelancer's USDC associated token account, `initialize_profile` if the profile is missing, then `create_invoice`.
4. After confirmation, the app re-reads the invoice from chain; only a verified invoice is shown in the share panel with its link, code and QR code.

### Pay an invoice

1. The checkout reads the invoice PDA and the freelancer's profile PDA from chain.
2. The app checks the payer's SOL and USDC balances and shows the exact USDC leaving the wallet and the recipient.
3. The payer signs `pay_invoice`.
4. The app re-reads the invoice and shows success only if the status is Paid and the payer matches the connected wallet.

### Reads

- By PDA: invoice (from the code), profile (from the wallet).
- `getProgramAccounts` with a memcmp filter on `freelancer`: dashboard and public profile.
- `getSignaturesForAddress` on the invoice PDA: create and pay transactions for receipts.
- Every RPC call retries with backoff. `NEXT_PUBLIC_SOLANA_RPC_URL` can point at a dedicated devnet RPC.

## Environment variables

| Name | Value |
|------|-------|
| NEXT_PUBLIC_CLUSTER | devnet |
| NEXT_PUBLIC_SOLANA_RPC_URL | Devnet RPC URL |
| NEXT_PUBLIC_PAYLINK_PROGRAM_ID | Program ID from Playground after deploy |
| NEXT_PUBLIC_USDC_MINT | Devnet USDC mint from Circle's docs |
| FX_API_URL (optional) | `https://open.er-api.com/v6/latest/USD` (ExchangeRate-API Open Access; no key, attribution required) |

No variable is a secret. No private key is ever needed by the app.

## Trust and security

| Threat | Mitigation |
|--------|------------|
| Phishing links | Public profile, code lookup, QR from a separate device, checkout always shows the freelancer name and address |
| Wrong amount or recipient | Program enforces recipient, mint and exact amount; app shows a transaction preview |
| Double payment or replay | Status flips to Paid in the same transaction; a second payment fails |
| Fake token | Program accepts only the USDC mint constant |
| Self-payment | Program rejects payer == freelancer; numbers labelled "on-chain payment record" |
| Stale FX | USDC fixed at creation; rate shown; fallback labelled indicative |
| RPC outage | Retry with backoff, friendly retry state, optional dedicated RPC |
| Injected text | React escaping only, length limits on-chain and in the form |
| Key leakage | No keys in code or repo; `.gitignore` covers env and keypair files |

## Known design limits

- Phantom and Solflare do not tell a dApp which network they are on, so the wrong-network warning is a hint plus a friendly message when simulation fails.
- The FX cache and rate limit live in serverless memory and can reset at any time. That is intentional: nothing is stored.
- On-chain text limits count UTF-8 bytes, so the forms count bytes too.
