import type { InvoiceAccount } from "./types";

type PaidInvoiceRow = {
  account: Pick<InvoiceAccount, "status" | "paidAt">;
};

export function getRecentPaidInvoices<T extends PaidInvoiceRow>(
  invoices: readonly T[]
): T[] {
  return invoices
    .filter(({ account }) => "paid" in account.status)
    .sort((left, right) => {
      const leftPaidAt = BigInt(left.account.paidAt.toString());
      const rightPaidAt = BigInt(right.account.paidAt.toString());
      return leftPaidAt === rightPaidAt ? 0 : leftPaidAt > rightPaidAt ? -1 : 1;
    })
    .slice(0, 5);
}
