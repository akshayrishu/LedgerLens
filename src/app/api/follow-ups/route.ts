import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const ALLOWED_STATUSES = new Set([
  "PENDING",
  "NOTICE_SENT",
  "PAYMENT_HELD",
  "RESOLVED",
]);

function normalizeGstin(gstin?: string | null): string {
  return (gstin || "").trim().toUpperCase();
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
    const countOnly = searchParams.get("countOnly") === "1";

    const unresolvedCount = await prisma.reconciliationItem.count({
      where: {
        flaggedForFollowUp: true,
        followUpStatus: { not: "RESOLVED" },
        run: { userId: user.id },
      },
    });

    if (countOnly) {
      return NextResponse.json({ unresolvedCount });
    }

    const clientName = searchParams.get("clientName")?.trim() || null;
    const returnPeriod = searchParams.get("returnPeriod")?.trim() || null;

    const runWhere: Record<string, any> = { userId: user.id };
    if (clientName && clientName !== "ALL") {
      runWhere.clientName = clientName;
    }
    if (returnPeriod && returnPeriod !== "ALL") {
      runWhere.returnPeriod = returnPeriod;
    }

    const [flaggedItems, vendorContacts] = await Promise.all([
      prisma.reconciliationItem.findMany({
        where: {
          flaggedForFollowUp: true,
          run: runWhere,
        },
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
        orderBy: [{ taxDifference: "desc" }, { createdAt: "desc" }],
      }),
      prisma.vendorContact.findMany({
        where: { userId: user.id },
      }),
    ]);

    const contactMap = new Map<
      string,
      { email: string | null; phone: string | null; updatedAt: string }
    >();
    for (const contact of vendorContacts) {
      contactMap.set(normalizeGstin(contact.gstin), {
        email: contact.email,
        phone: contact.phone,
        updatedAt: contact.updatedAt.toISOString(),
      });
    }

    const items = flaggedItems.map((item) => {
      const status = ALLOWED_STATUSES.has(item.followUpStatus)
        ? item.followUpStatus
        : "PENDING";
      const contact = contactMap.get(normalizeGstin(item.gstin)) || {
        email: null,
        phone: null,
        updatedAt: null,
      };

      return {
        id: item.id,
        runId: item.runId,
        clientName: item.run.clientName,
        returnPeriod: item.run.returnPeriod,
        supplierName: item.supplierName,
        gstin: item.gstin,
        invoiceNumber: item.invoiceNumber,
        invoiceValue: item.invoiceValue,
        gstr2bValue: item.gstr2bValue,
        taxDifference: item.taxDifference,
        matchStatus: item.matchStatus,
        flaggedForFollowUp: item.flaggedForFollowUp,
        followUpStatus: status,
        resolutionNote: item.resolutionNote,
        lastContactedAt: item.lastContactedAt
          ? item.lastContactedAt.toISOString()
          : null,
        createdAt: item.createdAt.toISOString(),
        vendorEmail: contact.email,
        vendorPhone: contact.phone,
      };
    });

    const pendingCount = items.filter((i) => i.followUpStatus === "PENDING").length;
    const noticeSentCount = items.filter(
      (i) => i.followUpStatus === "NOTICE_SENT"
    ).length;
    const paymentHeldCount = items.filter(
      (i) => i.followUpStatus === "PAYMENT_HELD"
    ).length;
    const resolvedCount = items.filter(
      (i) => i.followUpStatus === "RESOLVED"
    ).length;
    const totalItcAtRisk = items
      .filter((i) => i.followUpStatus !== "RESOLVED")
      .reduce((sum, i) => sum + Math.abs(i.taxDifference || 0), 0);

    return NextResponse.json({
      items,
      kpis: {
        totalCount: items.length,
        pendingCount,
        noticeSentCount,
        paymentHeldCount,
        resolvedCount,
        totalItcAtRisk: Math.round(totalItcAtRisk * 100) / 100,
      },
      unresolvedCount,
    });
  } catch (error: any) {
    console.error("GET /api/follow-ups error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to fetch follow-ups" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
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

    const body = await req.json();
    const {
      itemId,
      itemIds,
      followUpStatus,
      resolutionNote,
      gstin,
      vendorEmail,
      vendorPhone,
    } = body as {
      itemId?: string;
      itemIds?: string[];
      followUpStatus?: string;
      resolutionNote?: string | null;
      gstin?: string;
      vendorEmail?: string | null;
      vendorPhone?: string | null;
    };

    if (followUpStatus !== undefined && !ALLOWED_STATUSES.has(followUpStatus)) {
      return NextResponse.json(
        { error: "Invalid followUpStatus value" },
        { status: 400 }
      );
    }

    const targetIds =
      Array.isArray(itemIds) && itemIds.length > 0
        ? itemIds
        : itemId
        ? [itemId]
        : [];

    if (targetIds.length === 0 && !gstin) {
      return NextResponse.json(
        { error: "itemId or gstin is required" },
        { status: 400 }
      );
    }

    let updatedItems: any[] = [];
    if (targetIds.length > 0) {
      const owned = await prisma.reconciliationItem.findMany({
        where: {
          id: { in: targetIds },
          run: { userId: user.id },
        },
        select: { id: true, gstin: true },
      });

      if (owned.length !== targetIds.length) {
        return NextResponse.json(
          { error: "Follow-up item not found" },
          { status: 404 }
        );
      }

      if (followUpStatus) {
        const updateData: Record<string, any> = {
          followUpStatus,
          resolutionNote:
            followUpStatus === "RESOLVED"
              ? resolutionNote?.trim() || "Resolved"
              : null,
        };
        if (followUpStatus === "NOTICE_SENT") {
          updateData.lastContactedAt = new Date();
        }

        updatedItems = await prisma.$transaction(
          owned.map((item) =>
            prisma.reconciliationItem.update({
              where: { id: item.id },
              data: updateData,
            })
          )
        );
      }
    }

    // Optionally persist vendor contact info (email/phone) against GSTIN
    const normalizedGstin = normalizeGstin(gstin);
    if (normalizedGstin && (vendorEmail !== undefined || vendorPhone !== undefined)) {
      const contactUpdate: Record<string, string | null> = {};
      if (vendorEmail !== undefined) {
        contactUpdate.email = vendorEmail?.trim() || null;
      }
      if (vendorPhone !== undefined) {
        contactUpdate.phone = vendorPhone?.trim() || null;
      }

      await prisma.vendorContact.upsert({
        where: {
          userId_gstin: {
            userId: user.id,
            gstin: normalizedGstin,
          },
        },
        update: contactUpdate,
        create: {
          userId: user.id,
          gstin: normalizedGstin,
          email: vendorEmail?.trim() || null,
          phone: vendorPhone?.trim() || null,
        },
      });
    }

    const unresolvedCount = await prisma.reconciliationItem.count({
      where: {
        flaggedForFollowUp: true,
        followUpStatus: { not: "RESOLVED" },
        run: { userId: user.id },
      },
    });

    return NextResponse.json({
      items: updatedItems,
      unresolvedCount,
    });
  } catch (error: any) {
    console.error("PATCH /api/follow-ups error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to update follow-up" },
      { status: 500 }
    );
  }
}
