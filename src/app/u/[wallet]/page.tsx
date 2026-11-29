import type { Metadata } from "next";
import { PublicProfile } from "@/components/profile/PublicProfile";

export const metadata: Metadata = {
  title: "Freelancer profile | PayLink",
  description: "View a freelancer's public on-chain payment record.",
};

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ wallet: string }>;
}) {
  const { wallet } = await params;
  return <PublicProfile rawWallet={wallet} />;
}
