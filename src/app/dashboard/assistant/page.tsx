import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AssistantClient from "@/components/AssistantClient";

export const dynamic = "force-dynamic";

export default async function AssistantPage() {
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

  const latestRun = await prisma.reconciliationRun.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: { id: true, returnPeriod: true, createdAt: true },
  });

  return (
    <AssistantClient
      hasLatestRun={Boolean(latestRun)}
      latestRunPeriod={latestRun?.returnPeriod || null}
      userFirm={user.firmName || (session.user as { firmName?: string })?.firmName}
    />
  );
}
