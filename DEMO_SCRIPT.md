# PayLink demo script (target: 2:30)

## Before recording

- Use the deployed Devnet demo URL when one is available; otherwise use `http://localhost:3000`.
- Have two separate browser profiles ready: Ada's freelancer wallet and Daniel's payer wallet. Both Phantom or Solflare wallets must be connected to Devnet and funded with test SOL; Daniel also needs Devnet USDC.
- Keep the Solana Explorer Devnet tab available. Do not show seed phrases, private keys or wallet recovery screens.

| Time | Exact actions and narration |
|---|---|
| 0:00-0:15 | On the PayLink home page, say: “Ada is a designer in Lagos. Her Berlin client Daniel needs a clear invoice and a way to verify payment without an expensive international transfer.” Click **Create** in the header. |
| 0:15-0:55 | Click **Connect wallet**, choose Ada's wallet and approve the connection. Enter **Ada Designs** as the display name if asked, **5000** as Amount, select **NGN** for Currency, enter **Brand identity design** as Description, and choose **24 hours** for Invoice validity. Point out the quote and fixed USDC amount, then click **Create invoice** and approve the single transaction in the wallet. |
| 0:55-1:10 | When the success alert and share panel appear, show the formatted code and QR code. Copy the invoice link or code. Switch to Daniel's separate browser profile. |
| 1:10-1:35 | Click **Pay** in the header, paste the code into **Invoice code**, and click **Find invoice**. On checkout, show the freelancer address, description, local and USDC amounts, expiry and exact recipient in the payment preview. |
| 1:35-1:55 | Click **Connect wallet**, choose Daniel's wallet and approve the connection. Click **Pay [displayed amount] USDC** and approve the payment in Daniel's wallet. Show the timeline progress until **Payment verified on Solana** appears. |
| 1:55-2:15 | Click **View receipt**. Show the Paid status, Verified on Solana badge, payer address, created and paid timestamps, and links for the create transaction, payment transaction and invoice account. Open the payment transaction link in Explorer. |
| 2:15-2:30 | Close with: “The Anchor program is deployed on Solana Devnet at `57rPQ254hm8SqvDy9gZApc83KjwFLidPwZYDBrYXfEMB`. It enforces the invoice status, exact USDC transfer and payer rules on-chain. PayLink is a Devnet demo, not a fiat off-ramp.” |

Keep the recording under three minutes. The exchange quote can change; describe the displayed quote rather than promising a fixed local-to-USDC rate.
