import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const { id } = await params;

    // Find the item and verify ownership through the run
    const item = await prisma.reconciliationItem.findUnique({
      where: { id },
      include: { run: true },
    });

    if (!item || item.run.userId !== user.id) {
      return NextResponse.json(
        { error: "Reconciliation item not found" },
        { status: 404 }
      );
    }

    const body = await req.json();
    const { reviewNote } = body;

    if (typeof reviewNote !== "string" || reviewNote.trim().length === 0) {
      return NextResponse.json(
        { error: "reviewNote must be a non-empty string" },
        { status: 400 }
      );
    }

    const updated = await prisma.reconciliationItem.update({
      where: { id },
      data: {
        reviewNote: reviewNote.trim(),
        reviewedAt: new Date(),
        reviewedBy: session.user.name ?? session.user.email ?? "Unknown",
      },
    });

    return NextResponse.json({ item: updated });
  } catch (error: any) {
    console.error("POST /api/reconciliation/items/[id]/review error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to save review note" },
      { status: 500 }
    );
  }
}
