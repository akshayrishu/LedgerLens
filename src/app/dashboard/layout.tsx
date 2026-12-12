import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import DashboardSidebar from "@/components/dashboard-sidebar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  let initialFollowUpCount = 0;
  if (session.user?.email) {
    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });
    if (user) {
      initialFollowUpCount = await prisma.reconciliationItem.count({
        where: {
          flaggedForFollowUp: true,
          followUpStatus: { not: "RESOLVED" },
          run: { userId: user.id },
        },
      });
    }
  }

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900 overflow-hidden font-sans antialiased">
      <DashboardSidebar
        userName={session.user?.name}
        userEmail={session.user?.email}
        userFirm={(session.user as { firmName?: string })?.firmName}
        initialFollowUpCount={initialFollowUpCount}
      />
      <main className="flex-1 flex flex-col h-screen overflow-y-auto bg-slate-50">
        {children}
      </main>
    </div>
  );
}
