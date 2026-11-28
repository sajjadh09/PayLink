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

There is no database and no server-side state. The chain is the source of truth. See [ARCHITECTURE.md](./ARCHITECTURE.md).

```text
Browser (Next.js app on Vercel)
  |-- wallet-adapter (Phantom, Solflare) --signs--> Solana devnet
  |-- reads via RPC: invoice PDA, profile PDA, getProgramAccounts, signatures
  |-- /api/fx      FX proxy (60 s in-memory cache, labelled fallback table)
  '-- /api/health  RPC check and current slot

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
| Program ID | _Added after deployment from Solana Playground_ |
| Program on Explorer | _Added after deployment_ |
| USDC mint (devnet, from Circle's docs) | `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` |
| Live demo | _Added after Vercel deployment_ |
| Demo video | _Added before submission_ |

## Solana libraries and SDKs

- Rust: `anchor-lang` and `anchor-spl` 0.29.0 (the versions Solana Playground supports)
- TypeScript: `@coral-xyz/anchor` (pinned to match the Playground IDL), `@solana/web3.js`, `@solana/spl-token`, `@solana/wallet-adapter-*`

## Setup on Windows

Windows only. No WSL, Docker or Linux tools are needed. Full PowerShell steps are added with the app scaffold (Prompt 2).

Prerequisites: Node.js LTS 20.9 or newer, Git for Windows, VS Code, and Chrome, Edge or Brave with Phantom or Solflare switched to devnet. The Solana program is built and deployed in [Solana Playground](https://beta.solpg.io) in the browser.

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
- The profile is an on-chain payment record, not a trust score. Someone could still pay themselves from a second wallet.

## Licence

[MIT](./LICENSE)
