import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { extractInvoiceSignals } from "@/lib/invoice-categorizer";

function cleanGstin(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z]/g, "");
}

function cleanInvNum(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z/\-_]/g, "");
}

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

    const baseWhere: any = { userId: user.id };
    if (returnPeriod && returnPeriod !== "ALL") {
      baseWhere.returnPeriod = returnPeriod;
    }
    if (clientName && clientName !== "ALL") {
      baseWhere.clientName = clientName;
    }

    // Fetch user's invoice uploads (PARSED only for reconciliation)
    const invoiceUploads = await prisma.invoiceUpload.findMany({
      where: baseWhere,
      include: {
        classification: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // Fetch user's GSTR-2B imports (VALIDATED or RECONCILED only)
    const gstr2bImports = await prisma.gstr2bImport.findMany({
      where: baseWhere,
      orderBy: { createdAt: "desc" },
    });

    // Fetch the latest reconciliation run
    const latestRun = await prisma.reconciliationRun.findFirst({
      where: baseWhere,
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    // Fetch all runs for history
    const runs = await prisma.reconciliationRun.findMany({
      where: baseWhere,
      orderBy: { createdAt: "desc" },
      take: 10,
    });

    // Enrich latestRun items with authoritative human-confirmed category from Purchase Register
    let enrichedLatestRun: any = latestRun;
    if (latestRun) {
      const catLookup = new Map<
        string,
        { categoryId: string; categoryName: string; invoiceUploadId: string }
      >();
      for (const up of invoiceUploads) {
        const cls = up.classification;
        if (
          cls &&
          (cls.status === "CONFIRMED" || cls.status === "MANUALLY_ASSIGNED") &&
          cls.confirmedCategoryId &&
          cls.confirmedCategoryName
        ) {
          const sig = extractInvoiceSignals(up);
          const key = `${cleanGstin(sig.gstin)}|${cleanInvNum(sig.invoiceNumber)}`;
          catLookup.set(key, {
            categoryId: cls.confirmedCategoryId,
            categoryName: cls.confirmedCategoryName,
            invoiceUploadId: up.id,
          });
        }
      }

      enrichedLatestRun = {
        ...latestRun,
        items: latestRun.items.map((item) => {
          const key = `${cleanGstin(item.gstin)}|${cleanInvNum(item.invoiceNumber)}`;
          const match = catLookup.get(key);
          return {
            ...item,
            confirmedCategoryId: match?.categoryId || null,
            confirmedCategoryName: match?.categoryName || null,
            invoiceUploadId: match?.invoiceUploadId || null,
          };
        }),
      };
    }

    return NextResponse.json({
      invoiceUploads,
      gstr2bImports,
      latestRun: enrichedLatestRun,
      runs,
    });
  } catch (error: any) {
    console.error("GET /api/reconciliation error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch reconciliation data" },
      { status: 500 }
    );
  }
}
