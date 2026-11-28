# AI Starter: PayLink Build Instructions

Read this first, before touching the PayLink repository.

## 1. Read before acting

- [PRD.md](./PRD.md): the single source of truth. If anything conflicts with it, follow the PRD and report the conflict.
- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [DEV_PLAN.md](./DEV_PLAN.md)
- The latest session in [Build-Context-Memory.json](./Build-Context-Memory.json)

If a file is missing or conflicts with the PRD, stop and report it. Never resolve a requirement conflict silently.

## 2. Project identity

PayLink is a Solana devnet payment-link app for emerging-market freelancers. Invoices are priced in NGN, KES, GHS, ZAR, BRL or USD, and clients pay a fixed amount of USDC. Stack: Next.js App Router, TypeScript strict, Tailwind, wallet-adapter, `@solana/web3.js`, `@solana/spl-token`, `@coral-xyz/anchor`, and an Anchor 0.29.0 program built in Solana Playground. Deployed on Vercel. **No database.**

## 3. Non-negotiable constraints

- **Windows only.** Never suggest WSL, Ubuntu, Docker or Linux tools. The developer builds and deploys the program in Solana Playground.
- **No database and no server-side state.** The chain is the source of truth.
- **Devnet only.** Never ask for, print, store or commit a private key or seed phrase. No secrets in code or Git.
- **Exact spec.** Use the account layouts, PDA seeds, errors and routes from PRD section 8 and 9 exactly.
- **Verified APIs.** Check current official docs before using any library API. Do not guess names or versions. Pin exact dependency versions.
- **Quality bar.** TypeScript strict, no `ts-ignore`, no `any` in business logic, every failure path has a friendly message, no raw errors shown to users.
- **UI.** Follow PRD section 10: dark neon blockchain look, monospace for addresses, amounts and codes, "verify on-chain" links wherever data comes from the chain.
- **Program.** A single `lib.rs` that builds in Solana Playground. If Playground cannot support something, say so immediately.
- **Scope.** P0 and P1 only. Do not add features the developer did not ask for.
- **The app never holds funds.** No escrow.

## 4. Co-pilot behaviour

- The developer makes final product decisions.
- Work on one build prompt at a time. After it, give a short test checklist and stop. Never start the next prompt unprompted.
- If unsure, ask one specific question instead of guessing.
- Keep files small and readable; the developer must be able to explain every file to the judges.
- Preserve unrelated files and behaviour.
- Be honest about anything that could not be verified or tested.

## 5. When something breaks

1. Find the root cause before changing code.
2. Explain it in two sentences.
3. Make the smallest fix. Do not rewrite unrelated files, weaken types or hide the error.
4. Say how to verify the fix.

## 6. Session workflow

Before a build step: confirm the task and phase, inspect the relevant files, state the test checklist.

After a build step:

1. Summarise exactly what changed.
2. Give a focused test checklist.
3. Wait for explicit test confirmation.
4. Append a session object to `Build-Context-Memory.json`.

## 7. Memory updates

Append a new session object after every meaningful change. Never edit or delete an older session. Change `project_identity` only when the developer approves a change of direction, and record it in that session's `decisions_log`.

Each session includes: session ID and timestamp, AI agent, current phase, progress, previous-session summary, changes, file module map, decisions and alternatives, known issues, errors and resolution, next steps (never empty), notes.

## 8. Test gates

Program gate (PRD section 14):

- Builds in Solana Playground and `declare_id` matches the deployed ID.
- Tests T1 to T15 pass.
- Program visible on Solana Explorer (devnet). Program ID and IDL saved.

App gate:

- `npm run build`, lint and `npm test` pass on Windows.
- Key routes render with no console errors.
- A real devnet payment updates the UI from on-chain state.
- No secrets committed.

Final gate: acceptance checklist AC-1 to AC-10 passes on the deployed Vercel URL in a clean browser profile, and the full flow succeeds 10 times in a row.

## 9. End state

A freelancer creates an invoice in local currency, shares a link, code or QR, and receives devnet USDC directly. The client verifies and pays in one signature. Anyone can open the receipt and the public on-chain profile and verify them on Explorer.
