import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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
    const { itemId, itemIds, flagged } = body as {
      itemId?: string;
      itemIds?: string[];
      flagged?: boolean;
    };

    if (typeof flagged !== "boolean") {
      return NextResponse.json(
        { error: "flagged must be a boolean" },
        { status: 400 }
      );
    }

    const targetIds = Array.isArray(itemIds) && itemIds.length > 0
      ? itemIds
      : itemId
      ? [itemId]
      : [];

    if (targetIds.length === 0) {
      return NextResponse.json(
        { error: "itemId is required" },
        { status: 400 }
      );
    }

    const items = await prisma.reconciliationItem.findMany({
      where: {
        id: { in: targetIds },
        run: { userId: user.id },
      },
      select: {
        id: true,
        followUpStatus: true,
      },
    });

    if (items.length !== targetIds.length) {
      return NextResponse.json(
        { error: "Reconciliation item not found" },
        { status: 404 }
      );
    }

    const updatedItems = await prisma.$transaction(
      items.map((item) => {
        const shouldDefaultPending =
          flagged && (!item.followUpStatus || item.followUpStatus.trim() === "");
        return prisma.reconciliationItem.update({
          where: { id: item.id },
          data: {
            flaggedForFollowUp: flagged,
            ...(shouldDefaultPending ? { followUpStatus: "PENDING" } : {}),
          },
        });
      })
    );

    const unresolvedCount = await prisma.reconciliationItem.count({
      where: {
        flaggedForFollowUp: true,
        followUpStatus: { not: "RESOLVED" },
        run: { userId: user.id },
      },
    });

    return NextResponse.json({
      item: updatedItems[0] || null,
      items: updatedItems,
      unresolvedCount,
    });
  } catch (error: any) {
    console.error("PATCH /api/reconciliation/flag error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to update follow-up flag" },
      { status: 500 }
    );
  }
}
