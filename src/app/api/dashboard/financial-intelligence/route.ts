import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sortPeriodsDesc } from "@/lib/period-utils";
import {
  FinancialIntelligenceData,
  ReconciliationStatusPoint,
  MonthlyTrendPoint,
  SupplierPerformancePoint,
  DiscrepancyCategoryPoint,
  DrillDownRecord,
  ItcMonthlyPoint,
  ItcComparisonMetrics,
} from "@/types/financial-intelligence";

export const dynamic = "force-dynamic";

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
    const clientNameParam = searchParams.get("clientName")?.trim() || null;
    const clientFilter =
      clientNameParam && clientNameParam !== "ALL"
        ? { clientName: clientNameParam }
        : {};

    // 1. Fetch all user runs with items in chronological order
    const runs = await prisma.reconciliationRun.findMany({
      where: { userId: user.id, ...clientFilter },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    // 2. Fetch all uploads and GSTR-2B imports for metadata
    const uploads = await prisma.invoiceUpload.findMany({
      where: { userId: user.id, ...clientFilter },
      select: {
        id: true,
        clientName: true,
        returnPeriod: true,
        status: true,
        extractedData: true,
        createdAt: true,
      },
    });

    const gstr2bImports = await prisma.gstr2bImport.findMany({
      where: { userId: user.id, ...clientFilter },
      select: {
        id: true,
        clientName: true,
        returnPeriod: true,
        totalCgst: true,
        totalSgst: true,
        totalIgst: true,
        extractedData: true,
        createdAt: true,
      },
    });

    // Extract all items across all runs
    const allItems: Array<any & { runPeriod: string; clientName: string }> = [];
    runs.forEach((r) => {
      r.items.forEach((item) => {
        allItems.push({
          ...item,
          runPeriod: r.returnPeriod || "Oct 2026",
          clientName: r.clientName || user.firmName || "Alpha CA Firm",
        });
      });
    });

    const totalInvoices = allItems.length;
    const matchedItems = allItems.filter((i) => i.matchStatus === "MATCHED");
    const mismatchItems = allItems.filter((i) => i.matchStatus === "VALUE_MISMATCH");
    const missingIn2bItems = allItems.filter((i) => i.matchStatus === "MISSING_IN_2B");
    const booksOnlyItems = allItems.filter((i) => i.matchStatus === "IN_BOOKS_ONLY");
    const flaggedItems = allItems.filter((i) => i.flaggedForFollowUp);

    const totalPurchaseValue = allItems.reduce(
      (sum, i) => sum + (i.invoiceValue || 0),
      0
    );
    const totalGstr2bValue = allItems.reduce(
      (sum, i) => sum + (i.gstr2bValue || 0),
      0
    );
    const claimableItc = matchedItems.reduce(
      (sum, i) => sum + (i.invoiceValue ?? i.gstr2bValue ?? 0),
      0
    );
    const unresolvedItcRisk = [
      ...mismatchItems,
      ...missingIn2bItems,
      ...booksOnlyItems,
    ].reduce((sum, i) => sum + Math.abs(i.taxDifference || i.invoiceValue || 0), 0);

    const potentialEligibleItc = claimableItc;

    const matchRate =
      totalInvoices > 0
        ? Math.round((matchedItems.length / totalInvoices) * 100)
        : 0;

    // ─── A. Status Distribution ────────────────────────────────────────────────
    const statusDistribution: ReconciliationStatusPoint[] = [
      {
        status: "MATCHED",
        label: "Matched",
        count: matchedItems.length,
        percentage:
          totalInvoices > 0
            ? Math.round((matchedItems.length / totalInvoices) * 100)
            : 0,
        value: claimableItc,
        color: "#10b981", // emerald-500
      },
      {
        status: "VALUE_MISMATCH",
        label: "Value Mismatch",
        count: mismatchItems.length,
        percentage:
          totalInvoices > 0
            ? Math.round((mismatchItems.length / totalInvoices) * 100)
            : 0,
        value: mismatchItems.reduce((sum, i) => sum + (i.taxDifference || 0), 0),
        color: "#f59e0b", // amber-500
      },
      {
        status: "MISSING_IN_2B",
        label: "Missing in 2B",
        count: missingIn2bItems.length,
        percentage:
          totalInvoices > 0
            ? Math.round((missingIn2bItems.length / totalInvoices) * 100)
            : 0,
        value: missingIn2bItems.reduce((sum, i) => sum + (i.gstr2bValue || 0), 0),
        color: "#f43f5e", // rose-500
      },
      {
        status: "IN_BOOKS_ONLY",
        label: "In Books Only",
        count: booksOnlyItems.length,
        percentage:
          totalInvoices > 0
            ? Math.round((booksOnlyItems.length / totalInvoices) * 100)
            : 0,
        value: booksOnlyItems.reduce((sum, i) => sum + (i.invoiceValue || 0), 0),
        color: "#6366f1", // indigo-500
      },
    ];

    // ─── B. Monthly / Period Trends ──────────────────────────────────────────
    // Group items by returnPeriod (or month created)
    const periodMap = new Map<string, { items: typeof allItems; date: Date }>();

    runs.forEach((r) => {
      const period = r.returnPeriod || "Oct 2026";
      const existing = periodMap.get(period);
      if (existing) {
        existing.items.push(
          ...r.items.map((i) => ({
            ...i,
            runPeriod: period,
            clientName: r.clientName || "Alpha CA Firm",
          }))
        );
      } else {
        periodMap.set(period, {
          items: r.items.map((i) => ({
            ...i,
            runPeriod: period,
            clientName: r.clientName || "Alpha CA Firm",
          })),
          date: r.createdAt,
        });
      }
    });

    const monthlyTrends: MonthlyTrendPoint[] = Array.from(periodMap.entries()).map(
      ([period, data]) => {
        const pItems = data.items;
        const pTotal = pItems.length;
        const pMatched = pItems.filter((i) => i.matchStatus === "MATCHED").length;
        const pMismatched = pItems.filter(
          (i) => i.matchStatus === "VALUE_MISMATCH"
        ).length;
        const pMissing = pItems.filter(
          (i) =>
            i.matchStatus === "MISSING_IN_2B" || i.matchStatus === "IN_BOOKS_ONLY"
        ).length;
        const pTotVal = pItems.reduce((s, i) => s + (i.invoiceValue || 0), 0);
        const pG2bVal = pItems.reduce((s, i) => s + (i.gstr2bValue || 0), 0);
        const pDiff = pItems.reduce(
          (s, i) => s + Math.abs(i.taxDifference || 0),
          0
        );

        return {
          period,
          dateKey: data.date.toISOString(),
          totalInvoices: pTotal,
          matched: pMatched,
          mismatched: pMismatched,
          missing: pMissing,
          totalValue: pTotVal,
          gstr2bValue: pG2bVal,
          taxDifference: pDiff,
          matchRate: pTotal > 0 ? Math.round((pMatched / pTotal) * 100) : 0,
        };
      }
    );

    // ─── C. Supplier Performance ──────────────────────────────────────────────
    const supplierMap = new Map<string, SupplierPerformancePoint>();
    allItems.forEach((i) => {
      const key = i.gstin || i.supplierName || "Unknown Supplier";
      const existing = supplierMap.get(key);
      const isMatched = i.matchStatus === "MATCHED";
      const isMismatch = i.matchStatus === "VALUE_MISMATCH";
      const isMissing =
        i.matchStatus === "MISSING_IN_2B" || i.matchStatus === "IN_BOOKS_ONLY";
      const diff = Math.abs(i.taxDifference || 0);

      if (existing) {
        existing.totalInvoices += 1;
        if (isMatched) existing.matchedCount += 1;
        if (isMismatch) existing.mismatchCount += 1;
        if (isMissing) existing.missingCount += 1;
        existing.totalValue += i.invoiceValue || 0;
        existing.gstr2bValue += i.gstr2bValue || 0;
        existing.taxDifference += diff;
        existing.matchRate =
          existing.totalInvoices > 0
            ? Math.round((existing.matchedCount / existing.totalInvoices) * 100)
            : 0;
        existing.riskScore = existing.taxDifference;
      } else {
        supplierMap.set(key, {
          gstin: i.gstin,
          supplierName: i.supplierName || "Unknown Supplier",
          totalInvoices: 1,
          matchedCount: isMatched ? 1 : 0,
          mismatchCount: isMismatch ? 1 : 0,
          missingCount: isMissing ? 1 : 0,
          totalValue: i.invoiceValue || 0,
          gstr2bValue: i.gstr2bValue || 0,
          taxDifference: diff,
          matchRate: isMatched ? 100 : 0,
          riskScore: diff,
        });
      }
    });

    const supplierPerformance: SupplierPerformancePoint[] = Array.from(
      supplierMap.values()
    ).sort((a, b) => b.totalInvoices - a.totalInvoices);

    // ─── D. ITC Analysis & Period Comparison ─────────────────────────────────
    // Determine current and previous periods for comparison
    const periods = Array.from(periodMap.keys());
    const currentPeriod = periods[periods.length - 1] || "Current Period";
    const previousPeriod =
      periods.length > 1 ? periods[periods.length - 2] : "Prior Period";

    const currentPeriodItems = periodMap.get(currentPeriod)?.items || [];
    const previousPeriodItems =
      periods.length > 1 ? periodMap.get(previousPeriod)?.items || [] : [];

    const claimableCurrent = currentPeriodItems
      .filter((i) => i.matchStatus === "MATCHED")
      .reduce((s, i) => s + (i.invoiceValue ?? i.gstr2bValue ?? 0), 0);

    const claimablePrevious = previousPeriodItems
      .filter((i) => i.matchStatus === "MATCHED")
      .reduce((s, i) => s + (i.invoiceValue ?? i.gstr2bValue ?? 0), 0);

    const claimableChange = claimableCurrent - claimablePrevious;
    const claimableChangePct =
      claimablePrevious > 0
        ? Math.round((claimableChange / claimablePrevious) * 100)
        : 0;

    const riskCurrent = currentPeriodItems
      .filter((i) => i.matchStatus !== "MATCHED")
      .reduce((s, i) => s + Math.abs(i.taxDifference || i.invoiceValue || 0), 0);

    const riskPrevious = previousPeriodItems
      .filter((i) => i.matchStatus !== "MATCHED")
      .reduce((s, i) => s + Math.abs(i.taxDifference || i.invoiceValue || 0), 0);

    const riskChange = riskCurrent - riskPrevious;
    const riskChangePct =
      riskPrevious > 0 ? Math.round((riskChange / riskPrevious) * 100) : 0;

    const matchRateCurrent =
      currentPeriodItems.length > 0
        ? Math.round(
            (currentPeriodItems.filter((i) => i.matchStatus === "MATCHED")
              .length /
              currentPeriodItems.length) *
              100
          )
        : 0;

    const matchRatePrevious =
      previousPeriodItems.length > 0
        ? Math.round(
            (previousPeriodItems.filter((i) => i.matchStatus === "MATCHED")
              .length /
              previousPeriodItems.length) *
              100
          )
        : 0;

    const periodComparison: ItcComparisonMetrics = {
      currentPeriod,
      previousPeriod,
      claimableCurrent,
      claimablePrevious,
      claimableChange,
      claimableChangePct,
      riskCurrent,
      riskPrevious,
      riskChange,
      riskChangePct,
      matchRateCurrent,
      matchRatePrevious,
      matchRateChange: matchRateCurrent - matchRatePrevious,
      invoicesCurrent: currentPeriodItems.length,
      invoicesPrevious: previousPeriodItems.length,
      invoicesChange: currentPeriodItems.length - previousPeriodItems.length,
    };

    const itcMonthlyTrends: ItcMonthlyPoint[] = Array.from(
      periodMap.entries()
    ).map(([p, data]) => {
      const items = data.items;
      const purchaseItc = items.reduce((s, i) => s + (i.invoiceValue || 0), 0);
      const gstr2bItc = items.reduce((s, i) => s + (i.gstr2bValue || 0), 0);
      const claimable = items
        .filter((i) => i.matchStatus === "MATCHED")
        .reduce((s, i) => s + (i.invoiceValue ?? i.gstr2bValue ?? 0), 0);
      const atRisk = items
        .filter((i) => i.matchStatus !== "MATCHED")
        .reduce((s, i) => s + Math.abs(i.taxDifference || 0), 0);

      return {
        period: p,
        purchaseItc,
        gstr2bItc,
        claimableItc: claimable,
        unresolvedExposure: atRisk,
      };
    });

    // ─── E. Discrepancy Category Breakdown ────────────────────────────────────
    const categoryCounts: Record<
      string,
      { count: number; diff: number; label: string; severity: any; color: string }
    > = {
      MISSING_IN_GSTR2B: {
        count: 0,
        diff: 0,
        label: "Invoice Missing in GSTR-2B",
        severity: "HIGH",
        color: "#f43f5e",
      },
      MISSING_IN_PURCHASE_REGISTER: {
        count: 0,
        diff: 0,
        label: "Missing in Purchase Register",
        severity: "MEDIUM",
        color: "#6366f1",
      },
      TAXABLE_VALUE_MISMATCH: {
        count: 0,
        diff: 0,
        label: "Taxable Value Mismatch",
        severity: "HIGH",
        color: "#f59e0b",
      },
      SGST_MISMATCH: {
        count: 0,
        diff: 0,
        label: "SGST Difference",
        severity: "MEDIUM",
        color: "#3b82f6",
      },
      CGST_MISMATCH: {
        count: 0,
        diff: 0,
        label: "CGST Difference",
        severity: "MEDIUM",
        color: "#06b6d4",
      },
      IGST_MISMATCH: {
        count: 0,
        diff: 0,
        label: "IGST Difference",
        severity: "HIGH",
        color: "#8b5cf6",
      },
      INVOICE_VALUE_MISMATCH: {
        count: 0,
        diff: 0,
        label: "Total Invoice Value Mismatch",
        severity: "HIGH",
        color: "#ea580c",
      },
      MULTIPLE_FIELD_DISCREPANCY: {
        count: 0,
        diff: 0,
        label: "Multiple-Field Discrepancy",
        severity: "CRITICAL",
        color: "#e11d48",
      },
    };

    // Classify non-matched items into discrepancy categories
    const nonMatchedItems = allItems.filter((i) => i.matchStatus !== "MATCHED");

    nonMatchedItems.forEach((item) => {
      let catKey = "INVOICE_VALUE_MISMATCH";
      const diff = Math.abs(item.taxDifference || 0);

      if (item.matchStatus === "MISSING_IN_2B") {
        catKey = "MISSING_IN_GSTR2B";
      } else if (item.matchStatus === "IN_BOOKS_ONLY") {
        catKey = "MISSING_IN_PURCHASE_REGISTER";
      } else if (item.matchStatus === "VALUE_MISMATCH") {
        // Heuristic category assignment from value and diff characteristics
        if (diff > 50000) {
          catKey = "MULTIPLE_FIELD_DISCREPANCY";
        } else if (item.invoiceValue && item.gstr2bValue) {
          const ratio = diff / item.invoiceValue;
          if (Math.abs(ratio - 0.09) < 0.02 || Math.abs(ratio - 0.06) < 0.02) {
            catKey = "SGST_MISMATCH";
          } else if (Math.abs(ratio - 0.18) < 0.02) {
            catKey = "IGST_MISMATCH";
          } else if (ratio > 0.3) {
            catKey = "TAXABLE_VALUE_MISMATCH";
          } else {
            catKey = "INVOICE_VALUE_MISMATCH";
          }
        } else {
          catKey = "INVOICE_VALUE_MISMATCH";
        }
      }

      if (categoryCounts[catKey]) {
        categoryCounts[catKey].count += 1;
        categoryCounts[catKey].diff += diff;
      }
    });

    const totalDiscrepancies = nonMatchedItems.length;
    const discrepancyCategories: DiscrepancyCategoryPoint[] = Object.entries(
      categoryCounts
    )
      .filter(([_, data]) => data.count > 0)
      .map(([cat, data]) => ({
        category: cat,
        label: data.label,
        count: data.count,
        percentage:
          totalDiscrepancies > 0
            ? Math.round((data.count / totalDiscrepancies) * 100)
            : 0,
        totalDifference: data.diff,
        color: data.color,
        severity: data.severity,
      }))
      .sort((a, b) => b.count - a.count);

    // ─── F. Drill-Down Records ────────────────────────────────────────────────
    const drillDownRecords: DrillDownRecord[] = allItems.map((item) => {
      let catKey = "MATCHED";
      let catLabel = "Fully Reconciled";

      if (item.matchStatus === "MISSING_IN_2B") {
        catKey = "MISSING_IN_GSTR2B";
        catLabel = "Invoice Missing in GSTR-2B";
      } else if (item.matchStatus === "IN_BOOKS_ONLY") {
        catKey = "MISSING_IN_PURCHASE_REGISTER";
        catLabel = "Missing in Purchase Register";
      } else if (item.matchStatus === "VALUE_MISMATCH") {
        const diff = Math.abs(item.taxDifference || 0);
        if (diff > 50000) {
          catKey = "MULTIPLE_FIELD_DISCREPANCY";
          catLabel = "Multiple-Field Discrepancy";
        } else {
          catKey = "INVOICE_VALUE_MISMATCH";
          catLabel = "Invoice Value Mismatch";
        }
      }

      return {
        id: item.id,
        runId: item.runId,
        invoiceNumber: item.invoiceNumber,
        supplierName: item.supplierName || "Unknown Supplier",
        gstin: item.gstin,
        invoiceValue: item.invoiceValue,
        gstr2bValue: item.gstr2bValue,
        taxDifference: item.taxDifference,
        matchStatus: item.matchStatus,
        category: catKey,
        categoryLabel: catLabel,
        period: item.runPeriod,
        clientName: item.clientName,
        flaggedForFollowUp: Boolean(item.flaggedForFollowUp),
        reviewNote: item.reviewNote,
      };
    });

    // ─── Filter Options ───────────────────────────────────────────────────────
    const distinctPeriods = sortPeriodsDesc(
      Array.from(new Set(allItems.map((i) => i.runPeriod)))
    );
    const distinctSuppliers = Array.from(
      new Map(
        allItems.map((i) => [
          i.gstin,
          { gstin: i.gstin, name: i.supplierName || i.gstin },
        ])
      ).values()
    );

    const filterOptions = {
      periods: distinctPeriods.length > 0 ? distinctPeriods : ["Oct 2026"],
      suppliers: distinctSuppliers,
      statuses: [
        { value: "ALL", label: "All Statuses" },
        { value: "MATCHED", label: "Matched" },
        { value: "VALUE_MISMATCH", label: "Value Mismatch" },
        { value: "IN_BOOKS_ONLY", label: "In Books Only" },
        { value: "MISSING_IN_2B", label: "Missing in 2B" },
      ],
      categories: [
        { value: "ALL", label: "All Categories" },
        ...discrepancyCategories.map((c) => ({
          value: c.category,
          label: c.label,
        })),
      ],
    };

    const payload: FinancialIntelligenceData = {
      summary: {
        totalInvoices,
        matchedInvoices: matchedItems.length,
        mismatchedInvoices: mismatchItems.length,
        missingInvoices: missingIn2bItems.length,
        booksOnlyInvoices: booksOnlyItems.length,
        flaggedInvoices: flaggedItems.length,
        matchRate,
        totalPurchaseValue,
        totalGstr2bValue,
        claimableItc,
        unresolvedItcRisk,
        potentialEligibleItc,
      },
      statusDistribution,
      monthlyTrends,
      supplierPerformance,
      itcAnalysis: {
        totalPurchaseItc: totalPurchaseValue,
        gstr2bItc: totalGstr2bValue,
        matchedClaimableItc: claimableItc,
        unresolvedExposure: unresolvedItcRisk,
        estimatedBlockedItc: booksOnlyItems.reduce(
          (s, i) => s + (i.invoiceValue || 0),
          0
        ),
        periodComparison,
        monthlyTrends: itcMonthlyTrends,
      },
      discrepancyCategories,
      drillDownRecords,
      filterOptions,
    };

    return NextResponse.json({ success: true, data: payload });
  } catch (error: any) {
    console.error("GET /api/dashboard/financial-intelligence error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to load financial intelligence" },
      { status: 500 }
    );
  }
}
