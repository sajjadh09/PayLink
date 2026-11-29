# PayLink

**Shareable Solana devnet invoices, paid directly in USDC.**

PayLink is a non-custodial invoicing demo for freelancers working with international clients. A freelancer creates an invoice in local currency; a client reviews the fixed USDC amount, pays from a Solana wallet, and anyone can verify the result on-chain.

Built for the Dev3pack Global Hackathon, Solana track. **Devnet only; no real money.**

## The problem

Freelancers in Nigeria, Kenya, Ghana, South Africa, Brazil and similar markets can have difficulty receiving international payments. Traditional processors may restrict access, while wires can be slow and costly and local currency values can change while a payment is in transit.

## The solution

PayLink records the invoice and payment on Solana instead of relying on an application database. The freelancer sees the exchange rate and final USDC amount before signing. The client sees the recipient and exact amount before paying. USDC moves directly from the payer's token account to the freelancer's token account; PayLink never takes custody.

## How it works

1. Connect Phantom or Solflare on Devnet and create an invoice in NGN, KES, GHS, ZAR, BRL or USD.
2. Review the rate, final USDC amount, public name/description and expiry. Sign one transaction to create the freelancer's USDC token account if needed, initialize a missing profile, and create the invoice.
3. Share the generated code, `/pay/CODE` link or QR code.
4. The client opens the public checkout, reviews the invoice and payment preview, connects a wallet and signs `pay_invoice`.
5. After confirmation, PayLink re-reads the invoice and verifies the paid status and payer. The public receipt shows the on-chain details and Explorer links.

## Architecture

There is no database and no persistent application state. Invoice and profile accounts on Solana are the source of truth. The FX route has only a per-process, in-memory cache and best-effort rate limit.

```text
Browser: Next.js App Router, TypeScript, Tailwind
  |-- Phantom / Solflare wallet adapter signs transactions
  |-- Solana RPC reads invoice/profile PDAs and invoice transaction signatures
  |-- /api/fx      ExchangeRate-API proxy, 60-second in-memory cache, fallback table
  '-- /api/health  Devnet RPC check; NetworkPill uses the HTTP-200 soft response
        |
        v
Solana Devnet: Anchor program "paylink"
  |-- FreelancerProfile PDA: ["profile", authority]
  |-- Invoice PDA:           ["invoice", 8 code bytes]
  '-- initialize_profile | create_invoice | cancel_invoice | pay_invoice
```

### Routes implemented

| Route | What it does |
|---|---|
| `/` | Product landing page and links to create or look up an invoice |
| `/create` | Create and share an on-chain invoice |
| `/pay` | Look up an invoice code |
| `/pay/[code]` | Public invoice checkout and payment |
| `/receipt/[code]` | Public on-chain receipt and transaction links |
| `/u/[wallet]` | Public freelancer profile and paid-invoice record |
| `/help/devnet` | Devnet SOL and USDC funding guidance |
| `/api/fx?currency=NGN` | FX quote, with the supported currency set validated by the route |
| `/api/health` | Strict Devnet RPC status check |
| `/api/health?soft=1` | Browser-safe HTTP 200 health response, including when RPC is unavailable |
| `/dev/components` | Development-only component showcase; intentionally returns 404 in production |

The freelancer dashboard is **not implemented**. Public profiles show the on-chain payment record and paid invoices only; they are not trust scores and never list unpaid invoices.

## Solana program

- **Deployed program ID:** `57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB`
- **Explorer:** [PayLink program on Solana Explorer (Devnet)](https://explorer.solana.com/address/57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB?cluster=devnet)
- **Devnet USDC mint:** `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`
- **Rust source and Playground tests:** [`program/`](./program/)
- **Build/deploy environment:** Solana Playground; the deployed address is configured by `NEXT_PUBLIC_PAYLINK_PROGRAM_ID`.

The checked-in `program/src/lib.rs` keeps Solana Playground's `declare_id!` placeholder (`11111111111111111111111111111111`), which Playground replaces when building/deploying. The deployed address above is the confirmed app configuration; synchronize the source ID in Playground before rebuilding or redeploying.

### Instructions and accounts

Amounts are USDC base units (six decimals), local amounts are minor units, and timestamps are Unix seconds.

| Instruction | Effect | Accounts (Anchor IDL names) |
|---|---|---|
| `initialize_profile(name)` | Creates a freelancer profile | `authority`, `profile`, `systemProgram` |
| `create_invoice(code, amount, localAmount, localCurrency, description, expiresAt)` | Creates a pending invoice with a fixed USDC amount | `freelancer`, `profile`, `invoice`, `mint`, `systemProgram` |
| `cancel_invoice()` | Cancels the owner's pending invoice | `freelancer`, `invoice` |
| `pay_invoice()` | Transfers the exact invoice amount, records payer/time, and updates the freelancer profile in the same transaction | `payer`, `invoice`, `freelancerProfile`, `mint`, `payerTokenAccount`, `freelancerTokenAccount`, `tokenProgram` |

| Account | PDA seeds | Stored data |
|---|---|---|
| `FreelancerProfile` | `["profile", authority public key]` | Authority, display name, completed count, total received, creation time, bump |
| `Invoice` | `["invoice", 8 code bytes]` | Freelancer, code, mint, USDC/local amounts and currency, description, status, timestamps, payer, bump |

Codes use `23456789ABCDEFGHJKMNPQRSTUVWXYZ` and display as `PL-XXXX-XXXX`. The program rejects self-payment, invalid mints/accounts, non-pending or expired invoices, invalid codes and oversized text.

### Program errors

| Code | Error | Meaning |
|---:|---|---|
| 6000 | `InvalidAmount` | Amount must be positive |
| 6001 | `InvalidExpiry` | Expiry must be in the future |
| 6002 | `DescriptionTooLong` | Description exceeds 80 UTF-8 bytes |
| 6003 | `NameTooLong` | Name exceeds 32 UTF-8 bytes |
| 6004 | `InvalidCode` | Code is outside the safe alphabet |
| 6005 | `InvalidMint` | Mint is not the configured Devnet USDC |
| 6006 | `InvoiceNotPending` | Invoice is already paid or cancelled |
| 6007 | `InvoiceExpired` | Invoice has expired |
| 6008 | `SelfPayment` | Freelancer cannot pay their own invoice |
| 6009 | `Unauthorized` | Signer is not the invoice owner |
| 6010 | `InvalidTokenAccount` | Token account owner or mint is wrong |
| 6011 | `MathOverflow` | On-chain payment total overflowed |

### Solana libraries and SDKs

- Rust program: `anchor-lang` and `anchor-spl` 0.29.0, built in Solana Playground.
- TypeScript client: `@coral-xyz/anchor` 0.29.0 for the legacy Playground IDL, `@solana/web3.js` 1.99.0, `@solana/spl-token` 0.4.15.
- Wallets: `@solana/wallet-adapter-react` 0.15.40, React UI 0.9.40, base 0.9.28, Phantom 0.9.30 and Solflare 0.6.34.
- App and tests: Next.js 16.4.6 App Router, React 19.3.1, TypeScript 5.9.3 strict, Tailwind CSS 4.3.5, Vitest 5.1.2 and `qrcode.react` 4.2.0.

These are the exact versions in `package.json`; do not upgrade the Anchor client or web3.js independently of the legacy IDL integration.

## Windows PowerShell setup

Use Node.js 22.x (22.12 or newer), Git for Windows, and Chrome, Edge or Brave. Install Phantom or Solflare and select Devnet. The Anchor program is built in Solana Playground; this repository does not require WSL, Docker or a local Rust toolchain.

```powershell
git clone https://github.com/sajjadh09/PayLink.git
Set-Location PayLink
npm ci
Copy-Item .env.example .env.local
npm run check:program
npm run dev
```

Open `http://localhost:3000`. To verify the health route, open `http://localhost:3000/api/health`.

Run the automated checks in PowerShell:

```powershell
npm test
npm run typecheck
npm run build
```

`npm run check:program` is a read-only Devnet check; it sends no transaction and signs nothing.

## Environment variables

Copy `.env.example` to `.env.local` for local development. Vercel needs the following public variables in each environment where the app runs:

| Variable | Required | Value |
|---|---|---|
| `NEXT_PUBLIC_CLUSTER` | Yes | `devnet` |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | Yes | `https://api.devnet.solana.com` or a dedicated Devnet RPC URL |
| `NEXT_PUBLIC_PAYLINK_PROGRAM_ID` | Yes | `57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB` |
| `NEXT_PUBLIC_USDC_MINT` | Yes | `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` |
| `FX_API_URL` | Optional | `https://open.er-api.com/v6/latest/USD`; the app has this default and a labelled fallback |

There are no private-key, database or API-key environment variables. `FX_API_URL` is server-only.

## Deploying to Vercel

1. Import the GitHub repository into Vercel and keep the project root at the repository root.
2. In the Vercel project settings, select **Node.js 22.x**.
3. Add the four required `NEXT_PUBLIC_*` variables above to Production, Preview and Development as needed. Add `FX_API_URL` only if you want to override the default endpoint.
4. Deploy and check `/`, `/create`, `/pay`, `/help/devnet`, `/api/health`, and `/api/fx?currency=NGN`. A receipt requires an existing invoice code.

`package.json` declares the requested minimum Node engine (`>=22.12`). The application is Devnet-only; do not use production settings to imply mainnet support.

## Demo walkthrough

See [`DEMO_SCRIPT.md`](./DEMO_SCRIPT.md) for a timed 2:30 walkthrough. Use a funded freelancer wallet and a separate funded payer wallet, both on Devnet. Create an invoice, pay it from the second wallet, open its receipt and verify the transaction links on Explorer.

## Limitations and future work

- Devnet only; no real money, mainnet support, custody or fiat off-ramp.
- FX provider rates update daily. If the provider is unavailable, the UI labels fallback values **“Indicative, not live.”** Attribution links to ExchangeRate-API are displayed near the quote.
- FX cache and rate limiting are per-process and best-effort; serverless instances do not share their in-memory state.
- No dashboard, dashboard cancellation UI, cash-out preview or persistent database is implemented.
- Wallet-adapter cannot reliably report a wallet's selected network; the connected UI reminds users to confirm Devnet.
- Vercel deployment URL and recorded demo video have not been added to this repository.

Future work, if in scope, includes the dashboard, improving resilient FX caching, and a real off-ramp. Mainnet, custody, KYC, embedded wallets and a database remain out of scope.

## Licence

[MIT](./LICENSE)
