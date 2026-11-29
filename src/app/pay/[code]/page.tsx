import { InvoiceCheckout } from "@/components/pay/InvoiceCheckout";

export default async function InvoiceCheckoutPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <InvoiceCheckout code={code} />;
}
