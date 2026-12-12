import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
    const invoiceIds: string[] = Array.isArray(body.invoiceIds)
      ? body.invoiceIds
      : body.invoiceId
      ? [body.invoiceId]
      : [];
    const action: string = String(body.action || "").trim();
    const categoryId: string | null = body.categoryId ? String(body.categoryId) : null;
    const notes: string | undefined = body.notes ? String(body.notes).trim() : undefined;

    if (invoiceIds.length === 0) {
      return NextResponse.json(
        { error: "At least one invoice ID is required" },
        { status: 400 }
      );
    }

    if (
      !["ACCEPT_SUGGESTION", "ASSIGN_CATEGORY", "KEEP_PENDING", "REMOVE"].includes(
        action
      )
    ) {
      return NextResponse.json({ error: "Invalid approval action" }, { status: 400 });
    }

    // Verify target category if ASSIGN_CATEGORY
    let targetCategory: { id: string; name: string; clientName: string } | null = null;
    if (action === "ASSIGN_CATEGORY") {
      if (!categoryId) {
        return NextResponse.json(
          { error: "categoryId is required when assigning a category" },
          { status: 400 }
        );
      }
      targetCategory = await prisma.invoiceCategory.findUnique({
        where: { id: categoryId },
        select: { id: true, name: true, clientName: true, userId: true },
      }) as any;

      if (!targetCategory || (targetCategory as any).userId !== user.id) {
        return NextResponse.json(
          { error: "Selected category not found or unauthorized" },
          { status: 404 }
        );
      }
    }

    const uploads = await prisma.invoiceUpload.findMany({
      where: {
        id: { in: invoiceIds },
        userId: user.id,
      },
      include: { classification: true },
    });

    if (uploads.length === 0) {
      return NextResponse.json(
        { error: "No matching invoices found" },
        { status: 404 }
      );
    }

    const approver = user.name || user.email || "Chartered Accountant";
    const now = new Date();
    let updatedCount = 0;

    for (const upload of uploads) {
      const existing = upload.classification;
      const existingHistory = Array.isArray(existing?.history)
        ? (existing!.history as any[])
        : [];
      const previousCategory = existing?.confirmedCategoryName || null;
      const suggestedCategory = existing?.suggestedCategoryName || null;

      if (action === "ACCEPT_SUGGESTION") {
        if (!existing?.suggestedCategoryId || !existing?.suggestedCategoryName) {
          continue; // Nothing to accept for this invoice
        }

        const catExists = await prisma.invoiceCategory.findUnique({
          where: { id: existing.suggestedCategoryId },
          select: { id: true, name: true },
        });
        if (!catExists) continue;

        const entry = {
          id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: now.toISOString(),
          user: approver,
          action: "ACCEPTED_SUGGESTION",
          previousCategory,
          newCategory: catExists.name,
          suggestedCategory,
          notes: notes || "CA reviewed and accepted AI suggestion.",
        };

        await prisma.invoiceClassification.update({
          where: { invoiceUploadId: upload.id },
          data: {
            status: "CONFIRMED",
            confirmedCategoryId: catExists.id,
            confirmedCategoryName: catExists.name,
            approvedBy: approver,
            approvedAt: now,
            approvalAction: "ACCEPTED_SUGGESTION",
            history: [...existingHistory, entry],
          },
        });
        updatedCount += 1;
      } else if (action === "ASSIGN_CATEGORY" && targetCategory) {
        const hasSuggestion = Boolean(existing?.suggestedCategoryName);
        const isSameAsSuggestion =
          hasSuggestion && existing?.suggestedCategoryId === targetCategory.id;
        const approvalAction = isSameAsSuggestion
          ? "ACCEPTED_SUGGESTION"
          : hasSuggestion
          ? "CHANGED_CATEGORY"
          : "MANUALLY_ASSIGNED";
        const nextStatus = hasSuggestion ? "CONFIRMED" : "MANUALLY_ASSIGNED";

        const entry = {
          id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: now.toISOString(),
          user: approver,
          action: approvalAction,
          previousCategory,
          newCategory: targetCategory.name,
          suggestedCategory,
          notes:
            notes ||
            (approvalAction === "CHANGED_CATEGORY"
              ? `CA rejected suggestion (${suggestedCategory}) and assigned ${targetCategory.name}.`
              : `CA manually assigned ${targetCategory.name}.`),
        };

        await prisma.invoiceClassification.upsert({
          where: { invoiceUploadId: upload.id },
          create: {
            userId: user.id,
            invoiceUploadId: upload.id,
            clientName: upload.clientName || targetCategory.clientName,
            returnPeriod: upload.returnPeriod || "Oct 2026",
            status: nextStatus,
            confirmedCategoryId: targetCategory.id,
            confirmedCategoryName: targetCategory.name,
            approvedBy: approver,
            approvedAt: now,
            approvalAction,
            history: [entry],
          },
          update: {
            status: nextStatus,
            confirmedCategoryId: targetCategory.id,
            confirmedCategoryName: targetCategory.name,
            approvedBy: approver,
            approvedAt: now,
            approvalAction,
            history: [...existingHistory, entry],
          },
        });
        updatedCount += 1;
      } else if (action === "KEEP_PENDING") {
        const entry = {
          id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: now.toISOString(),
          user: approver,
          action: "KEPT_PENDING",
          previousCategory,
          newCategory: null,
          suggestedCategory,
          notes: notes || "Marked as Pending Review by CA.",
        };

        await prisma.invoiceClassification.upsert({
          where: { invoiceUploadId: upload.id },
          create: {
            userId: user.id,
            invoiceUploadId: upload.id,
            clientName: upload.clientName || user.firmName || "Alpha CA Firm",
            returnPeriod: upload.returnPeriod || "Oct 2026",
            status: "PENDING_REVIEW",
            history: [entry],
          },
          update: {
            status: "PENDING_REVIEW",
            confirmedCategoryId: null,
            confirmedCategoryName: null,
            history: [...existingHistory, entry],
          },
        });
        updatedCount += 1;
      } else if (action === "REMOVE") {
        if (!existing) continue;
        const entry = {
          id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timestamp: now.toISOString(),
          user: approver,
          action: "REMOVED",
          previousCategory,
          newCategory: null,
          suggestedCategory,
          notes: notes || "Classification removed by CA.",
        };

        await prisma.invoiceClassification.update({
          where: { invoiceUploadId: upload.id },
          data: {
            status: "NOT_CLASSIFIED",
            confirmedCategoryId: null,
            confirmedCategoryName: null,
            approvedBy: approver,
            approvedAt: now,
            approvalAction: "REMOVED",
            history: [...existingHistory, entry],
          },
        });
        updatedCount += 1;
      }
    }

    return NextResponse.json({
      success: true,
      updatedCount,
    });
  } catch (error: any) {
    console.error("POST /api/classifications/approve error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to update classification" },
      { status: 500 }
    );
  }
}
