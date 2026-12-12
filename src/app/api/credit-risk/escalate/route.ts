import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function cleanGstin(val?: string | null): string {
  if (!val) return "";
  return val.trim().toUpperCase().replace(/[^0-9A-Z]/g, "");
}

export async function POST(req: NextRequest) {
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
    const { gstin, itemIds } = body as {
      gstin?: string;
      itemIds?: string[];
    };

    const hasIds = Array.isArray(itemIds) && itemIds.length > 0;
    const normTargetGstin = cleanGstin(gstin);

    if (!hasIds && !normTargetGstin) {
      return NextResponse.json(
        { error: "gstin or itemIds is required" },
        { status: 400 }
      );
    }

    const candidates = await prisma.reconciliationItem.findMany({
      where: {
        run: { userId: user.id },
        matchStatus: { not: "MATCHED" },
        followUpStatus: { not: "RESOLVED" },
        ...(hasIds ? { id: { in: itemIds } } : {}),
      },
      select: {
        id: true,
        gstin: true,
        followUpStatus: true,
      },
    });

    const targetItems = hasIds
      ? candidates
      : candidates.filter((c) => cleanGstin(c.gstin) === normTargetGstin);

    if (targetItems.length > 0) {
      await prisma.$transaction(
        targetItems.map((item) => {
          const keepExistingStatus =
            item.followUpStatus === "NOTICE_SENT" ||
            item.followUpStatus === "PAYMENT_HELD";
          return prisma.reconciliationItem.update({
            where: { id: item.id },
            data: {
              flaggedForFollowUp: true,
              ...(keepExistingStatus ? {} : { followUpStatus: "PENDING" }),
            },
          });
        })
      );
    }

    const unresolvedCount = await prisma.reconciliationItem.count({
      where: {
        flaggedForFollowUp: true,
        followUpStatus: { not: "RESOLVED" },
        run: { userId: user.id },
      },
    });

    return NextResponse.json({
      success: true,
      escalatedCount: targetItems.length,
      unresolvedCount,
    });
  } catch (error: any) {
    console.error("POST /api/credit-risk/escalate error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to move vendor discrepancies to Follow-ups" },
      { status: 500 }
    );
  }
}
