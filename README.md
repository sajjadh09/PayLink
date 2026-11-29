# PayLink

**Get paid by anyone, anywhere, in seconds and for pennies.**

PayLink lets freelancers and merchants in emerging markets share an invoice link backed by a Solana program. The freelancer prices the work in local currency (NGN, KES, GHS, ZAR, BRL or USD), PayLink fixes the USDC amount, and the client pays from any Solana wallet. The program sends the USDC straight to the freelancer, marks the invoice paid and updates the freelancer's public on-chain payment record.

Built for the **Dev3pack Global Hackathon (Solana track)**, 27 to 29 November 2026. Devnet only.

## The problem

Freelancers in Nigeria, Kenya, Ghana, South Africa, Brazil and similar markets serve clients abroad, but getting paid is painful. International processors often block or restrict their accounts, wires and remittances take 3 to 10% in fees and days to arrive, and local currency volatility erodes income while money is in transit.

## The solution

1. The freelancer connects a wallet, enters an amount in local currency and sees the live rate and the final USDC amount.
2. They sign one transaction. The invoice is recorded on-chain and they get a link (`/pay/CODE`), a code (`PL-XXXX-XXXX`) and a QR code.
3. The client opens the link or types the code, checks the freelancer's name, address and amount, and pays with Phantom or Solflare.
4. The program transfers exactly that USDC to the freelancer, marks the invoice Paid and updates their profile in the same transaction.
5. Anyone can open the receipt or the freelancer's public profile and verify every number on Solana Explorer.

## Architecture

There is no database or persistent application state; the chain is the source of truth. `/api/fx` uses only an in-memory cache and best-effort rate limit. See [ARCHITECTURE.md](./ARCHITECTURE.md).

```text
Browser (Next.js app on Vercel)
  |-- wallet-adapter (Phantom, Solflare) --signs--> Solana devnet
  |-- reads via RPC: invoice PDA, profile PDA, getProgramAccounts, signatures
  |-- /api/fx      FX proxy (60 s in-memory cache, labelled fallback table)
  '-- /api/health  strict RPC check; NetworkPill uses the HTTP-200 soft check and current slot

Solana devnet
  '-- Anchor program "paylink"
        FreelancerProfile PDA  ["profile", authority]
        Invoice PDA            ["invoice", code]
        initialize_profile | create_invoice | cancel_invoice | pay_invoice
```

## Deployment

| Item | Value |
|------|-------|
| Network | Solana devnet |
| Program ID | `57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB` |
| Program on Explorer | [View on Solana Explorer (devnet)](https://explorer.solana.com/address/57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB?cluster=devnet) |
| USDC mint (devnet, from Circle's docs) | `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` |
| Live demo | _Added after Vercel deployment_ |
| Demo video | _Added before submission_ |

## Solana libraries and SDKs

- Rust: `anchor-lang` and `anchor-spl` 0.29.0 (the versions Solana Playground supports)
- TypeScript (exact pins): `@coral-xyz/anchor` 0.29.0 (reads the legacy IDL Playground exports), `@solana/web3.js` 1.99.0, `@solana/spl-token` 0.4.15, `@solana/wallet-adapter-react` 0.15.40, `@solana/wallet-adapter-react-ui` 0.9.40, `@solana/wallet-adapter-base` 0.9.28, `@solana/wallet-adapter-phantom` 0.9.30, `@solana/wallet-adapter-solflare` 0.6.34
- App: Next.js 16.4.6 (App Router), React 19.3.1, TypeScript 5.9.3 (strict), Tailwind CSS 4.3.5, qrcode.react 4.2.0, Vitest 5.1.2

## Setup on Windows

Windows only. No WSL, Docker or Linux tools are needed. The Solana program is built and deployed in [Solana Playground](https://beta.solpg.io) in the browser; its source is in `program/`.

**Prerequisites:** Node.js 22 LTS (22.12 or newer) or 24 LTS, Git for Windows, and Chrome, Edge or Brave with Phantom or Solflare switched to devnet.

Run these in **PowerShell**:

```powershell
# 1. Check Node and npm
node -v          # must print v22.12.0 or newer
npm -v

# 2. Clone and install (exact versions from package-lock.json)
git clone https://github.com/sajjadh09/PayLink.git
cd PayLink
npm ci

# 3. Create your local environment file (public values only)
Copy-Item .env.example .env.local

# 4. Check the deployed program on devnet (sends nothing, signs nothing)
npm run check:program

# 5. Run the app
npm run dev
# open http://localhost:3000 and http://localhost:3000/api/health
```

Other commands: `npm run build` (production build), `npm run typecheck`, `npm test`.

If PowerShell says running scripts is disabled when you run `npm`, run this once and open a new PowerShell window:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

### Environment variables

| Name | Value |
|------|-------|
| `NEXT_PUBLIC_CLUSTER` | `devnet` |
| `NEXT_PUBLIC_SOLANA_RPC_URL` | `https://api.devnet.solana.com` |
| `NEXT_PUBLIC_PAYLINK_PROGRAM_ID` | `57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB` |
| `NEXT_PUBLIC_USDC_MINT` | Devnet USDC (see `.env.example`) |
| `FX_API_URL` | `https://open.er-api.com/v6/latest/USD` (no key; cached for 60 seconds) |

The IDL in `src/lib/idl/paylink.json` is the one exported from Solana Playground, unchanged. It is the legacy Anchor format, so the app uses `@coral-xyz/anchor` 0.29.0. The IDL has no address, so the program ID comes from `NEXT_PUBLIC_PAYLINK_PROGRAM_ID`, and PDA seeds are derived in code: profile `["profile", authority]`, invoice `["invoice", 8 code bytes]`.

## Project documents

- [PRD.md](./PRD.md): product requirements, the single source of truth
- [ARCHITECTURE.md](./ARCHITECTURE.md): system design and data flow
- [DEV_PLAN.md](./DEV_PLAN.md): phases, build prompts and current status
- [AI_Starter.md](./AI_Starter.md): rules for any AI agent working on this repo
- [Build-Context-Memory.json](./Build-Context-Memory.json): append-only build log

## Security

- No private keys, seed phrases or secrets in code, logs or Git. `.env*` and keypair files are git-ignored.
- PayLink never holds funds. USDC moves directly from client to freelancer.
- The program only accepts the USDC mint, enforces the exact amount and recipient, and rejects self-payment and double payment.

## Limitations

- Devnet only. No mainnet, no real money.
- The cash-out preview is simulated and labelled as such.
- FX rate caching (60 s) and rate limiting on `/api/fx` are in-memory and best-effort only. Serverless instances do not share memory, so limits reset and caches differ between instances. When the FX source fails, a labelled fallback rate table is used.
- `/api/fx` uses ExchangeRate-API's free Open Access endpoint. It updates daily and permits caching. Its terms require attribution, shown beside the quote as a visible "Exchange rates by ExchangeRate-API" link to the provider. Fallback rates remain labelled "Indicative, not live".
- The profile is an on-chain payment record, not a trust score. Someone could still pay themselves from a second wallet.

## Licence

[MIT](./LICENSE)
