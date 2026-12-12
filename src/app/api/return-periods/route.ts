import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  normalizePeriod,
  parsePeriodSortValue,
  ReturnPeriodOption,
} from "@/lib/period-utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true, firmName: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const requestedClient = searchParams.get("clientName")?.trim() || null;
    const defaultClient = user.firmName || "Alpha CA Firm";

    // Lightweight metadata-only queries across all 3 data sources
    const [uploads, gstr2bImports, runs] = await Promise.all([
      prisma.invoiceUpload.findMany({
        where: { userId: user.id },
        select: { clientName: true, returnPeriod: true },
      }),
      prisma.gstr2bImport.findMany({
        where: { userId: user.id },
        select: { clientName: true, returnPeriod: true },
      }),
      prisma.reconciliationRun.findMany({
        where: { userId: user.id },
        select: { clientName: true, returnPeriod: true },
      }),
    ]);

    // Collect all distinct clients for this tenant
    const clientSet = new Set<string>();
    uploads.forEach((u) => clientSet.add((u.clientName || defaultClient).trim()));
    gstr2bImports.forEach((g) => clientSet.add((g.clientName || defaultClient).trim()));
    runs.forEach((r) => clientSet.add((r.clientName || defaultClient).trim()));

    if (clientSet.size === 0) {
      clientSet.add(defaultClient);
    }

    const clients = Array.from(clientSet).sort((a, b) => a.localeCompare(b));

    const filterByClient =
      requestedClient && requestedClient !== "ALL" ? requestedClient : null;

    const periodMap = new Map<string, ReturnPeriodOption>();

    const getOrCreate = (rawPeriod: string | null | undefined): ReturnPeriodOption => {
      const period = normalizePeriod(rawPeriod);
      let entry = periodMap.get(period);
      if (!entry) {
        entry = {
          period,
          purchaseRegisterAvailable: false,
          purchaseRegisterCount: 0,
          gstr2bAvailable: false,
          gstr2bCount: 0,
          reconciliationCompleted: false,
          reconciliationRunCount: 0,
        };
        periodMap.set(period, entry);
      }
      return entry;
    };

    // 1. Purchase Register periods
    for (const u of uploads) {
      const uClient = (u.clientName || defaultClient).trim();
      if (filterByClient && uClient !== filterByClient) continue;
      if (!u.returnPeriod) continue;
      const entry = getOrCreate(u.returnPeriod);
      entry.purchaseRegisterAvailable = true;
      entry.purchaseRegisterCount += 1;
    }

    // 2. GSTR-2B Import periods
    for (const g of gstr2bImports) {
      const gClient = (g.clientName || defaultClient).trim();
      if (filterByClient && gClient !== filterByClient) continue;
      if (!g.returnPeriod) continue;
      const entry = getOrCreate(g.returnPeriod);
      entry.gstr2bAvailable = true;
      entry.gstr2bCount += 1;
    }

    // 3. Reconciliation Run periods
    for (const r of runs) {
      const rClient = (r.clientName || defaultClient).trim();
      if (filterByClient && rClient !== filterByClient) continue;
      if (!r.returnPeriod) continue;
      const entry = getOrCreate(r.returnPeriod);
      entry.reconciliationCompleted = true;
      entry.reconciliationRunCount += 1;
    }

    // Sort descending chronologically (newest first)
    const periods = Array.from(periodMap.values()).sort((a, b) => {
      const va = parsePeriodSortValue(a.period);
      const vb = parsePeriodSortValue(b.period);
      if (va !== vb) return vb - va;
      return b.period.localeCompare(a.period);
    });

    return NextResponse.json({
      success: true,
      periods,
      clients,
      activeClient: filterByClient || clients[0] || defaultClient,
    });
  } catch (error: any) {
    console.error("GET /api/return-periods error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to discover return periods" },
      { status: 500 }
    );
  }
}
