import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { enrichRunWithCategories } from "@/lib/category-enrichment";
import DashboardClient, {
  SerializedReconciliationRun,
} from "@/components/DashboardClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
  });

  if (!user) {
    redirect("/login");
  }

  // 1. Fetch latest reconciliation run with items
  const latestRunRaw = await prisma.reconciliationRun.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  // 2. Fetch user's upload counts for empty state setup checklist
  const invoiceCount = await prisma.invoiceUpload.count({
    where: { userId: user.id },
  });

  const gstr2bCount = await prisma.gstr2bImport.count({
    where: { userId: user.id },
  });

  const enrichedRunRaw = await enrichRunWithCategories(user.id, latestRunRaw);

  // 3. Serialize dates to avoid Client Component hydration warnings
  const latestRun: SerializedReconciliationRun | null = enrichedRunRaw
    ? {
        ...enrichedRunRaw,
        createdAt: enrichedRunRaw.createdAt.toISOString(),
        items: enrichedRunRaw.items.map((item) => ({
          ...item,
          createdAt: item.createdAt.toISOString(),
        })),
      }
    : null;

  return (
    <DashboardClient
      userFirm={user.firmName || (session.user as { firmName?: string })?.firmName}
      latestRun={latestRun}
      invoiceCount={invoiceCount}
      gstr2bCount={gstr2bCount}
    />
  );
}
