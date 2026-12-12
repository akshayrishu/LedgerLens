import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { extractInvoiceSignals } from "@/lib/invoice-categorizer";
import {
  CategorizedInvoiceDTO,
  CategoryOverviewKPIs,
  ClassificationStatus,
  LinkedReconciliationInfo,
} from "@/types/categories";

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
      select: { id: true, firmName: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const clientName =
      searchParams.get("clientName")?.trim() || user.firmName || "Alpha CA Firm";
    const returnPeriod = searchParams.get("returnPeriod")?.trim() || "ALL";
    const categoryId = searchParams.get("categoryId")?.trim() || "ALL";
    const statusFilter = searchParams.get("status")?.trim() || "ALL";
    const reconStatusFilter = searchParams.get("reconciliationStatus")?.trim() || "ALL";
    const search = searchParams.get("search")?.trim().toLowerCase() || "";

    const uploadWhere: any = {
      userId: user.id,
      clientName,
    };
    if (returnPeriod && returnPeriod !== "ALL") {
      uploadWhere.returnPeriod = returnPeriod;
    }

    const [uploads, categories, runs, gstr2bImports] = await Promise.all([
      prisma.invoiceUpload.findMany({
        where: uploadWhere,
        include: {
          classification: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.invoiceCategory.findMany({
        where: { userId: user.id, clientName },
        select: { id: true, status: true },
      }),
      prisma.reconciliationRun.findMany({
        where: {
          userId: user.id,
          clientName,
          ...(returnPeriod !== "ALL" ? { returnPeriod } : {}),
        },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.gstr2bImport.findMany({
        where: { userId: user.id, clientName },
        select: { id: true, fileName: true, returnPeriod: true },
      }),
    ]);

    const gstr2bMap = new Map(gstr2bImports.map((g) => [g.id, g]));

    // Build lookup from uploadId -> latest run, and (gstin|invNum) -> ReconciliationItem
    const itemByKey = new Map<string, { item: any; run: any }>();
    for (const run of runs) {
      for (const item of run.items) {
        const key = `${cleanGstin(item.gstin)}|${cleanInvNum(item.invoiceNumber)}`;
        if (!itemByKey.has(key)) {
          itemByKey.set(key, { item, run });
        }
      }
    }

    const allDtos: CategorizedInvoiceDTO[] = uploads.map((u) => {
      const signals = extractInvoiceSignals({
        fileName: u.fileName,
        metadata: u.metadata,
        extractedData: u.extractedData,
      });

      const key = `${cleanGstin(signals.gstin)}|${cleanInvNum(signals.invoiceNumber)}`;
      const matchedRecon = itemByKey.get(key) || null;
      let reconciliation: LinkedReconciliationInfo | null = null;

      if (matchedRecon) {
        const g2b = gstr2bMap.get(matchedRecon.run.gstr2bImportId);
        reconciliation = {
          itemId: matchedRecon.item.id,
          runId: matchedRecon.run.id,
          matchStatus: matchedRecon.item.matchStatus,
          invoiceValue: matchedRecon.item.invoiceValue,
          gstr2bValue: matchedRecon.item.gstr2bValue,
          taxDifference: matchedRecon.item.taxDifference,
          gstr2bImportId: matchedRecon.run.gstr2bImportId,
          gstr2bFileName: g2b?.fileName || null,
          gstr2bReturnPeriod: g2b?.returnPeriod || matchedRecon.run.returnPeriod || null,
        };
      }

      const cls = u.classification;
      const clsStatus: ClassificationStatus =
        (cls?.status as ClassificationStatus) || "NOT_CLASSIFIED";

      return {
        id: u.id,
        fileName: u.fileName,
        fileType: u.fileType,
        fileSize: u.fileSize,
        uploadStatus: u.status,
        metadata: u.metadata,
        clientName: u.clientName || clientName,
        returnPeriod: u.returnPeriod || "Oct 2026",
        createdAt: u.createdAt.toISOString(),
        supplierName: signals.supplierName,
        gstin: signals.gstin,
        invoiceNumber: signals.invoiceNumber,
        invoiceDate: signals.invoiceDate,
        taxableValue: signals.taxableValue,
        cgst: signals.cgst,
        sgst: signals.sgst,
        igst: signals.igst,
        totalValue: signals.totalValue,
        extractedItemsText: signals.itemDescriptions,
        hsnCodes: signals.hsnCodes,
        classification: {
          id: cls?.id || null,
          status: clsStatus,
          suggestedCategoryId: cls?.suggestedCategoryId || null,
          suggestedCategoryName: cls?.suggestedCategoryName || null,
          suggestionReason: cls?.suggestionReason || null,
          suggestionConfidence:
            (cls?.suggestionConfidence as "HIGH" | "MEDIUM" | "LOW" | null) || null,
          supportingInfo: Array.isArray(cls?.supportingInfo)
            ? (cls.supportingInfo as string[])
            : [],
          suggestedAt: cls?.suggestedAt ? cls.suggestedAt.toISOString() : null,
          confirmedCategoryId: cls?.confirmedCategoryId || null,
          confirmedCategoryName: cls?.confirmedCategoryName || null,
          approvedBy: cls?.approvedBy || null,
          approvedAt: cls?.approvedAt ? cls.approvedAt.toISOString() : null,
          approvalAction: (cls?.approvalAction as any) || null,
          history: Array.isArray(cls?.history) ? (cls.history as any[]) : [],
        },
        reconciliation,
      };
    });

    // Compute live KPIs across all invoices in this client + returnPeriod
    const kpis: CategoryOverviewKPIs = {
      totalCategories: categories.length,
      activeCategories: categories.filter((c) => c.status === "ACTIVE").length,
      totalInvoices: allDtos.length,
      classifiedInvoices: allDtos.filter(
        (d) =>
          d.classification.status === "CONFIRMED" ||
          d.classification.status === "MANUALLY_ASSIGNED"
      ).length,
      unclassifiedInvoices: allDtos.filter(
        (d) =>
          d.classification.status === "NOT_CLASSIFIED" ||
          d.classification.status === "PENDING_REVIEW"
      ).length,
      awaitingReviewCount: allDtos.filter(
        (d) => d.classification.status === "SUGGESTED"
      ).length,
      confirmedCount: allDtos.filter(
        (d) => d.classification.status === "CONFIRMED"
      ).length,
    };

    // Apply filters
    let filtered = allDtos;

    if (categoryId !== "ALL") {
      if (categoryId === "UNCLASSIFIED") {
        filtered = filtered.filter((d) => !d.classification.confirmedCategoryId);
      } else {
        filtered = filtered.filter(
          (d) => d.classification.confirmedCategoryId === categoryId
        );
      }
    }

    if (statusFilter !== "ALL") {
      filtered = filtered.filter((d) => d.classification.status === statusFilter);
    }

    if (reconStatusFilter !== "ALL") {
      if (reconStatusFilter === "NOT_RECONCILED") {
        filtered = filtered.filter((d) => !d.reconciliation);
      } else {
        filtered = filtered.filter(
          (d) => d.reconciliation?.matchStatus === reconStatusFilter
        );
      }
    }

    if (search) {
      filtered = filtered.filter(
        (d) =>
          d.supplierName.toLowerCase().includes(search) ||
          d.gstin.toLowerCase().includes(search) ||
          (d.invoiceNumber && d.invoiceNumber.toLowerCase().includes(search)) ||
          d.fileName.toLowerCase().includes(search) ||
          (d.classification.confirmedCategoryName &&
            d.classification.confirmedCategoryName.toLowerCase().includes(search))
      );
    }

    return NextResponse.json({
      success: true,
      kpis,
      invoices: filtered,
    });
  } catch (error: any) {
    console.error("GET /api/classifications error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to load invoice classifications" },
      { status: 500 }
    );
  }
}
