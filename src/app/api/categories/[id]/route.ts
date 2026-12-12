import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function PATCH(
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
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const { id } = await params;
    const existing = await prisma.invoiceCategory.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    if (existing.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const updateData: any = {};

    if (body.name !== undefined) {
      const newName = String(body.name).trim();
      if (!newName) {
        return NextResponse.json(
          { error: "Category name cannot be empty" },
          { status: 400 }
        );
      }
      if (newName.toLowerCase() !== existing.name.toLowerCase()) {
        const duplicate = await prisma.invoiceCategory.findFirst({
          where: {
            userId: user.id,
            clientName: existing.clientName,
            name: { equals: newName, mode: "insensitive" },
            id: { not: existing.id },
          },
        });
        if (duplicate) {
          return NextResponse.json(
            { error: `Category "${duplicate.name}" already exists for ${existing.clientName}.` },
            { status: 409 }
          );
        }
      }
      updateData.name = newName;
    }

    if (body.description !== undefined) {
      updateData.description = body.description ? String(body.description).trim() : null;
    }

    if (body.icon !== undefined) {
      updateData.icon = body.icon ? String(body.icon).trim() : "Tag";
    }

    if (body.color !== undefined) {
      updateData.color = body.color ? String(body.color).trim() : "slate";
    }

    if (body.status === "ACTIVE" || body.status === "ARCHIVED") {
      updateData.status = body.status;
    }

    const updated = await prisma.invoiceCategory.update({
      where: { id },
      data: updateData,
    });

    // If renamed, keep confirmedCategoryName in sync on linked classifications
    if (updateData.name && updateData.name !== existing.name) {
      await prisma.invoiceClassification.updateMany({
        where: { confirmedCategoryId: id, userId: user.id },
        data: { confirmedCategoryName: updateData.name },
      });
    }

    return NextResponse.json({
      success: true,
      category: {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (error: any) {
    console.error("PATCH /api/categories/[id] error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to update category" },
      { status: 500 }
    );
  }
}
