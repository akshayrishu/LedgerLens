import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type {
  ConcentrationSegment,
  CreditRiskInvoiceSummary,
  CreditRiskResponse,
  RiskTier,
  VendorRiskProfile,
} from "@/types/credit-risk";

export const dynamic = "force-dynamic";

function cleanGstin(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z]/g, "");
}

function cleanInvNum(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z/\-_]/g, "");
}

function parseFlexibleDate(raw?: string | null): Date | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[\-/](\d{1,2})[\-/](\d{4})$/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1;
    const year = parseInt(dmyMatch[3], 10);
    const d = new Date(year, month, day);
    if (!Number.isNaN(d.getTime())) return d;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  return null;
}

function computeAgeDays(refDate: Date, nowMs: number): number {
  const diffMs = nowMs - refDate.getTime();
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const clientName = searchParams.get("clientName")?.trim() || null;
    const returnPeriod = searchParams.get("returnPeriod")?.trim() || null;

    const runWhere: Record<string, any> = { userId: user.id };
    const uploadWhere: Record<string, any> = { userId: user.id };
    if (clientName && clientName !== "ALL") {
      runWhere.clientName = clientName;
      uploadWhere.clientName = clientName;
    }
    if (returnPeriod && returnPeriod !== "ALL") {
      runWhere.returnPeriod = returnPeriod;
      uploadWhere.returnPeriod = returnPeriod;
    }

    const [runsCount, items, uploads] = await Promise.all([
      prisma.reconciliationRun.count({ where: runWhere }),
      prisma.reconciliationItem.findMany({
        where: { run: runWhere },
        include: {
          run: {
            select: {
              id: true,
              clientName: true,
              returnPeriod: true,
              createdAt: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.invoiceUpload.findMany({
        where: uploadWhere,
        select: {
          extractedData: true,
          createdAt: true,
        },
      }),
    ]);

    // Build O(1) invoiceDate lookup from InvoiceUpload extractedData
    const invoiceDateByKey = new Map<string, string>();
    for (const up of uploads) {
      const rows = Array.isArray(up.extractedData)
        ? up.extractedData
        : up.extractedData
        ? [up.extractedData]
        : [];
      for (const rec of rows as any[]) {
        const g = cleanGstin(rec?.gstin);
        const inv = cleanInvNum(rec?.invoiceNumber);
        const dt = rec?.invoiceDate ? String(rec.invoiceDate).trim() : null;
        if (g && inv && dt) {
          invoiceDateByKey.set(`${g}|${inv}`, dt);
        }
      }
    }

    const nowMs = Date.now();

    interface VendorAccumulator {
      gstin: string;
      supplierName: string;
      totalCount: number;
      matchedCount: number;
      mismatchCount: number;
      missingCount: number;
      unresolvedCount: number;
      unresolvedInBooksOnlyCount: number;
      unresolvedOtherMissingCount: number;
      unresolvedMismatchCount: number;
      itcAtRisk: number;
      rule37aRisk: boolean;
      rule37aMaxAgeDays: number;
      itemIds: string[];
      unresolvedItemIds: string[];
      invoices: CreditRiskInvoiceSummary[];
    }

    const vendorMap = new Map<string, VendorAccumulator>();

    // O(N) aggregation by supplier GSTIN
    for (const item of items) {
      const normGstin = cleanGstin(item.gstin) || item.supplierName.trim().toUpperCase();
      const invKey = `${cleanGstin(item.gstin)}|${cleanInvNum(item.invoiceNumber)}`;
      const extractedDateStr = invoiceDateByKey.get(invKey) || null;
      const refDate = parseFlexibleDate(extractedDateStr) ?? item.createdAt;
      const ageDays = computeAgeDays(refDate, nowMs);

      const isMatched = item.matchStatus === "MATCHED";
      const isMismatch = item.matchStatus === "VALUE_MISMATCH";
      const isInBooksOnly = item.matchStatus === "IN_BOOKS_ONLY";
      const isMissingIn2b = item.matchStatus === "MISSING_IN_2B";
      const isMissing = isInBooksOnly || isMissingIn2b;
      const followUpStatus = item.followUpStatus || "PENDING";
      const isUnresolved = !isMatched && followUpStatus !== "RESOLVED";

      const rawDiff = Math.abs(item.taxDifference || 0);
      const itemExposure = isUnresolved
        ? rawDiff > 0
          ? rawDiff
          : Math.abs(item.invoiceValue ?? item.gstr2bValue ?? 0)
        : 0;

      const invoiceSummary: CreditRiskInvoiceSummary = {
        id: item.id,
        invoiceNumber: item.invoiceNumber,
        returnPeriod: item.run.returnPeriod,
        clientName: item.run.clientName,
        matchStatus: item.matchStatus,
        followUpStatus,
        flaggedForFollowUp: item.flaggedForFollowUp,
        invoiceValue: item.invoiceValue,
        gstr2bValue: item.gstr2bValue,
        taxDifference: item.taxDifference,
        invoiceDate: extractedDateStr,
        ageDays,
      };

      let acc = vendorMap.get(normGstin);
      if (!acc) {
        acc = {
          gstin: item.gstin || normGstin,
          supplierName: item.supplierName || "Unknown Supplier",
          totalCount: 0,
          matchedCount: 0,
          mismatchCount: 0,
          missingCount: 0,
          unresolvedCount: 0,
          unresolvedInBooksOnlyCount: 0,
          unresolvedOtherMissingCount: 0,
          unresolvedMismatchCount: 0,
          itcAtRisk: 0,
          rule37aRisk: false,
          rule37aMaxAgeDays: 0,
          itemIds: [],
          unresolvedItemIds: [],
          invoices: [],
        };
        vendorMap.set(normGstin, acc);
      }

      if (
        acc.supplierName === "Unknown Supplier" &&
        item.supplierName &&
        item.supplierName !== "Unknown Supplier"
      ) {
        acc.supplierName = item.supplierName;
      }

      acc.totalCount += 1;
      if (isMatched) acc.matchedCount += 1;
      if (isMismatch) acc.mismatchCount += 1;
      if (isMissing) acc.missingCount += 1;

      acc.itemIds.push(item.id);
      acc.invoices.push(invoiceSummary);

      if (isUnresolved) {
        acc.unresolvedCount += 1;
        acc.unresolvedItemIds.push(item.id);
        acc.itcAtRisk += itemExposure;

        if (isInBooksOnly) {
          acc.unresolvedInBooksOnlyCount += 1;
          acc.rule37aRisk = true;
          if (ageDays > acc.rule37aMaxAgeDays) {
            acc.rule37aMaxAgeDays = ageDays;
          }
        } else if (isMissingIn2b) {
          acc.unresolvedOtherMissingCount += 1;
        } else if (isMismatch) {
          acc.unresolvedMismatchCount += 1;
        }
      }
    }

    const vendors: VendorRiskProfile[] = [];

    for (const acc of vendorMap.values()) {
      const discrepancyCount = acc.mismatchCount + acc.missingCount;
      const matchRate =
        acc.totalCount > 0
          ? Math.round((acc.matchedCount / acc.totalCount) * 100)
          : 0;

      // Dynamic compliance score (0-100) with penalties for unresolved IN_BOOKS_ONLY / missing-in-2B & mismatches
      const baseRate =
        acc.totalCount > 0 ? (acc.matchedCount / acc.totalCount) * 100 : 0;
      const unfiledPenalty =
        acc.totalCount > 0
          ? (acc.unresolvedInBooksOnlyCount / acc.totalCount) * 35 +
            (acc.unresolvedOtherMissingCount / acc.totalCount) * 20 +
            (acc.unresolvedMismatchCount / acc.totalCount) * 10
          : 0;

      const resolvedBonus =
        acc.totalCount > 0 && acc.unresolvedCount === 0 && discrepancyCount > 0
          ? ((discrepancyCount / acc.totalCount) * 85)
          : 0;

      const complianceScore = Math.max(
        0,
        Math.min(100, Math.round(baseRate + resolvedBonus - unfiledPenalty))
      );

      const roundedExposure = Math.round(acc.itcAtRisk * 100) / 100;

      let riskTier: RiskTier;
      if (
        complianceScore < 50 ||
        ((acc.unresolvedInBooksOnlyCount > 0 ||
          acc.unresolvedOtherMissingCount > 0) &&
          roundedExposure >= 10000)
      ) {
        riskTier = "High Risk";
      } else if (complianceScore >= 80 && roundedExposure === 0) {
        riskTier = "Reliable";
      } else {
        riskTier = "Watch-list";
      }

      const recommendedHold = riskTier === "Reliable" ? 0 : roundedExposure;

      vendors.push({
        gstin: acc.gstin,
        supplierName: acc.supplierName,
        totalCount: acc.totalCount,
        matchedCount: acc.matchedCount,
        mismatchCount: acc.mismatchCount,
        missingCount: acc.missingCount,
        discrepancyCount,
        unresolvedCount: acc.unresolvedCount,
        matchRate,
        complianceScore,
        itcAtRisk: roundedExposure,
        recommendedHold,
        riskTier,
        rule37aRisk: acc.rule37aRisk,
        rule37aMaxAgeDays: acc.rule37aMaxAgeDays,
        itemIds: acc.itemIds,
        unresolvedItemIds: acc.unresolvedItemIds,
        invoices: acc.invoices,
      });
    }

    // Sort vendors by ITC at Risk descending, then lowest compliance score
    vendors.sort((a, b) => {
      if (b.itcAtRisk !== a.itcAtRisk) return b.itcAtRisk - a.itcAtRisk;
      return a.complianceScore - b.complianceScore;
    });

    const totalItcExposed =
      Math.round(vendors.reduce((sum, v) => sum + v.itcAtRisk, 0) * 100) / 100;
    const highRiskVendors = vendors.filter(
      (v) => v.riskTier === "High Risk"
    ).length;
    const recommendedHold =
      Math.round(vendors.reduce((sum, v) => sum + v.recommendedHold, 0) * 100) /
      100;
    const rule37aWatchlist = vendors.filter((v) => v.rule37aRisk).length;

    const concentration: ConcentrationSegment[] = [];
    if (totalItcExposed > 0) {
      const exposedVendors = vendors.filter((v) => v.itcAtRisk > 0);
      for (const v of exposedVendors) {
        concentration.push({
          gstin: v.gstin,
          supplierName: v.supplierName,
          itcAtRisk: v.itcAtRisk,
          sharePct: Math.round((v.itcAtRisk / totalItcExposed) * 100),
        });
      }
    }

    const payload: CreditRiskResponse = {
      hasRuns: runsCount > 0,
      kpis: {
        totalItcExposed,
        highRiskVendors,
        recommendedHold,
        rule37aWatchlist,
      },
      concentration,
      vendors,
    };

    return NextResponse.json(payload);
  } catch (error: any) {
    console.error("GET /api/credit-risk error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to compute vendor credit risk" },
      { status: 500 }
    );
  }
}
