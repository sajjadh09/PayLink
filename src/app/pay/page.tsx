import { InvoiceLookupForm } from "@/components/pay/InvoiceLookupForm";

export const metadata = {
  title: "Pay an invoice | PayLink",
  description: "Look up a PayLink invoice by its short code.",
};

export default function PayPage() {
  return <InvoiceLookupForm />;
}
