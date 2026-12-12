import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import FollowUpsClient from "@/components/follow-ups/FollowUpsClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Vendor Follow-ups | LedgerLens",
  description:
    "Manage flagged discrepancies, send automated supplier notices, and resolve pending ITC at risk.",
};

export default async function FollowUpsPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    redirect("/login");
  }

  return <FollowUpsClient />;
}
