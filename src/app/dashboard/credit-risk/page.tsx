import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import CreditRiskClient from "@/components/credit-risk/CreditRiskClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Supplier Credit Risk | LedgerLens",
  description:
    "Monitor vendor compliance scores, Rule 37A reversal risk, and recommended GST payment holds.",
};

export default async function CreditRiskPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    redirect("/login");
  }

  return <CreditRiskClient />;
}
