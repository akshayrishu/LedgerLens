import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { enrichRunWithCategories } from "@/lib/category-enrichment";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const returnPeriod = searchParams.get("returnPeriod")?.trim() || null;
    const clientName = searchParams.get("clientName")?.trim() || null;

    const runWhere: any = { userId: user.id };
    const uploadWhere: any = { userId: user.id };
    const gstr2bWhere: any = { userId: user.id };

    if (returnPeriod && returnPeriod !== "ALL") {
      runWhere.returnPeriod = returnPeriod;
      uploadWhere.returnPeriod = returnPeriod;
      gstr2bWhere.returnPeriod = returnPeriod;
    }

    if (clientName && clientName !== "ALL") {
      runWhere.clientName = clientName;
      uploadWhere.clientName = clientName;
      gstr2bWhere.clientName = clientName;
    }

    const latestRun = await prisma.reconciliationRun.findFirst({
      where: runWhere,
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    const invoiceCount = await prisma.invoiceUpload.count({
      where: uploadWhere,
    });

    const gstr2bCount = await prisma.gstr2bImport.count({
      where: gstr2bWhere,
    });

    const enrichedLatestRun = await enrichRunWithCategories(user.id, latestRun);

    return NextResponse.json({
      latestRun: enrichedLatestRun,
      invoiceCount,
      gstr2bCount,
      userFirm: user.firmName,
      returnPeriod,
      clientName,
    });
  } catch (error: any) {
    console.error("GET /api/dashboard error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch dashboard data" },
      { status: 500 }
    );
  }
}
