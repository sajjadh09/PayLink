import { CreateInvoiceForm } from "@/components/create/CreateInvoiceForm";

export const metadata = {
  title: "Create an invoice | PayLink",
  description: "Create and share an on-chain USDC invoice on Solana Devnet.",
};

export default function CreateInvoicePage() {
  return <CreateInvoiceForm />;
}
