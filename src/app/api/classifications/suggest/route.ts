import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_CATEGORIES,
  extractInvoiceSignals,
  suggestInvoiceCategory,
} from "@/lib/invoice-categorizer";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
      select: { id: true, name: true, email: true, firmName: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const body = await req.json();
    const clientName =
      String(body.clientName || "").trim() || user.firmName || "Alpha CA Firm";
    const returnPeriod = body.returnPeriod ? String(body.returnPeriod).trim() : "ALL";
    const invoiceIds: string[] = Array.isArray(body.invoiceIds)
      ? body.invoiceIds
      : [];

    // Ensure client has categories (seed defaults if empty)
    const catCount = await prisma.invoiceCategory.count({
      where: { userId: user.id, clientName },
    });
    if (catCount === 0) {
      await prisma.invoiceCategory.createMany({
        data: DEFAULT_CATEGORIES.map((c) => ({
          userId: user.id,
          clientName,
          name: c.name,
          description: c.description,
          icon: c.icon,
          color: c.color,
          status: "ACTIVE",
          createdBy: user.name || user.email || "System",
        })),
        skipDuplicates: true,
      });
    }

    const activeCategories = await prisma.invoiceCategory.findMany({
      where: { userId: user.id, clientName, status: "ACTIVE" },
      select: { id: true, name: true, description: true },
    });

    const uploadWhere: any = {
      userId: user.id,
      clientName,
    };
    if (invoiceIds.length > 0) {
      uploadWhere.id = { in: invoiceIds };
    } else if (returnPeriod !== "ALL") {
      uploadWhere.returnPeriod = returnPeriod;
    }

    const uploads = await prisma.invoiceUpload.findMany({
      where: uploadWhere,
      include: { classification: true },
    });

    // Build prior confirmed supplier -> category map for this client
    const confirmedClassifications = await prisma.invoiceClassification.findMany({
      where: {
        userId: user.id,
        clientName,
        status: { in: ["CONFIRMED", "MANUALLY_ASSIGNED"] },
        confirmedCategoryId: { not: null },
      },
      include: {
        invoiceUpload: {
          select: { fileName: true, metadata: true, extractedData: true },
        },
      },
    });

    const supplierCategoryMap = new Map<
      string,
      { categoryId: string; categoryName: string }
    >();
    for (const c of confirmedClassifications) {
      if (!c.confirmedCategoryId || !c.confirmedCategoryName) continue;
      const sig = extractInvoiceSignals(c.invoiceUpload);
      if (sig.gstin) {
        supplierCategoryMap.set(sig.gstin, {
          categoryId: c.confirmedCategoryId,
          categoryName: c.confirmedCategoryName,
        });
      }
      if (sig.supplierName && sig.supplierName !== "Unknown Supplier") {
        supplierCategoryMap.set(sig.supplierName.toLowerCase(), {
          categoryId: c.confirmedCategoryId,
          categoryName: c.confirmedCategoryName,
        });
      }
    }

    let suggestedCount = 0;
    let skippedConfirmedCount = 0;
    let pendingReviewCount = 0;

    for (const upload of uploads) {
      // NEVER override an existing human-confirmed or manually-assigned category
      if (
        upload.classification &&
        (upload.classification.status === "CONFIRMED" ||
          upload.classification.status === "MANUALLY_ASSIGNED")
      ) {
        skippedConfirmedCount += 1;
        continue;
      }

      const signals = extractInvoiceSignals(upload);
      const priorSupplierCategory =
        (signals.gstin ? supplierCategoryMap.get(signals.gstin) : null) ||
        (signals.supplierName
          ? supplierCategoryMap.get(signals.supplierName.toLowerCase())
          : null) ||
        null;

      const result = await suggestInvoiceCategory({
        upload,
        activeCategories,
        priorSupplierCategory,
      });

      const nextStatus = result.suggestedCategoryId
        ? "SUGGESTED"
        : "PENDING_REVIEW";

      if (result.suggestedCategoryId) {
        suggestedCount += 1;
      } else {
        pendingReviewCount += 1;
      }

      const existingHistory = Array.isArray(upload.classification?.history)
        ? (upload.classification!.history as any[])
        : [];

      const historyEntry = {
        id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        user: "LedgerLens AI Assistant",
        action: result.suggestedCategoryId ? "AI_SUGGESTED" : "AI_PENDING_REVIEW",
        previousCategory: upload.classification?.confirmedCategoryName || null,
        newCategory: null,
        suggestedCategory: result.suggestedCategoryName,
        notes: result.suggestionReason,
      };

      await prisma.invoiceClassification.upsert({
        where: { invoiceUploadId: upload.id },
        create: {
          userId: user.id,
          invoiceUploadId: upload.id,
          clientName: upload.clientName || clientName,
          returnPeriod: upload.returnPeriod || "Oct 2026",
          status: nextStatus,
          suggestedCategoryId: result.suggestedCategoryId,
          suggestedCategoryName: result.suggestedCategoryName,
          suggestionReason: result.suggestionReason,
          suggestionConfidence: result.suggestionConfidence,
          supportingInfo: result.supportingInfo,
          suggestedAt: new Date(),
          history: [historyEntry],
        },
        update: {
          status: nextStatus,
          suggestedCategoryId: result.suggestedCategoryId,
          suggestedCategoryName: result.suggestedCategoryName,
          suggestionReason: result.suggestionReason,
          suggestionConfidence: result.suggestionConfidence,
          supportingInfo: result.supportingInfo,
          suggestedAt: new Date(),
          history: [...existingHistory, historyEntry],
        },
      });
    }

    return NextResponse.json({
      success: true,
      processed: uploads.length,
      suggestedCount,
      pendingReviewCount,
      skippedConfirmedCount,
    });
  } catch (error: any) {
    console.error("POST /api/classifications/suggest error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to generate category suggestions" },
      { status: 500 }
    );
  }
}
