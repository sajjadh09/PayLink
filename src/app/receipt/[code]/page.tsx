import type { Metadata } from "next";
import { InvoiceReceipt } from "@/components/receipt/InvoiceReceipt";

export const metadata: Metadata = {
  title: "Payment receipt | PayLink",
  description: "Verify a PayLink invoice and its on-chain payment details.",
};

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <InvoiceReceipt rawCode={code} />;
}
