# PayLink: instructions for AI assistants

Hackathon build for the Dev3pack Global Hackathon (Solana track). Before any work, read in this order: `PRD.md` (the source of truth, it wins over the prompts), `DEV_PLAN.md`, `Build-Context-Memory.json`, `AI_Starter.md`, `README.md`.

## Status
- The Anchor program is deployed on devnet: `57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB`. Tests T1 to T15 pass.
- Prompts 2 (scaffold) and 3 (design system and landing) are done. Next is Prompt 4, the chain library. Prompt texts are in the developer's Build Prompts document.

## Rules
- Windows only (PowerShell). Never suggest WSL, Docker or Linux tools. The program is built in Solana Playground.
- Devnet only. No database and no server state. Never ask for, print or commit a private key, seed phrase or keypair.
- Use `src/lib/idl/paylink.json` exactly as it is. Never regenerate or edit it. It is legacy Anchor IDL, so use `@coral-xyz/anchor` 0.29.0 with `@solana/web3.js` 1.99.0. Do not change any pinned version in `package.json`.
- The program ID comes from `NEXT_PUBLIC_PAYLINK_PROGRAM_ID`. Derive PDAs by hand: profile `["profile", authority]`, invoice `["invoice", 8 code bytes]`. Let the Anchor client compute discriminators.
- The USDC mint `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` goes only in the program constant and `NEXT_PUBLIC_USDC_MINT`.
- TypeScript strict. No `any` in business logic and no `ts-ignore`. Show users friendly error messages, never raw errors.
- UI: follow PRD section 10. Reuse `src/components/ui`, the tokens in `src/styles/globals.css`, and `cn()` from `src/lib/cn.ts`. The text colour for background is `night`, not `base`.
- Scope is P0 and P1 only.
- Work one prompt at a time. After each one: commit to `main`, update the DEV_PLAN status table, append a new session to `Build-Context-Memory.json` (never edit older sessions), give a short test checklist, then STOP.
- On errors: give the root cause in two sentences, then the smallest fix. Don't touch unrelated files.
- If unsure, ask one specific question.
